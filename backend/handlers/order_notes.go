package handlers

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
)

// verifyOrderAccess loads the order and checks caller's access based on role/group/assignment.
func verifyOrderAccess(c *gin.Context, orderID string) bool {
	userID, role, groupID := middleware.GetClaims(c)
	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ?", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการคำสั่ง"})
		return false
	}
	return checkOrderAccess(c, &order, userID, role, groupID)
}

// GET /api/orders/:id/notes
func GetOrderNotes(c *gin.Context) {
	orderID := c.Param("id")
	userID, role, _ := middleware.GetClaims(c)

	if !verifyOrderAccess(c, orderID) {
		return
	}

	query := db.DB.Where("order_id = ?", orderID).Preload("Author")

	// Non-admin/head cannot see private notes
	if role != models.RoleAdmin && role != models.RoleHead && role != models.RoleDirector {
		query = query.Where("is_private = false OR author_id = ?", userID)
	}

	var notes []models.OrderNote
	if err := query.Order("created_at ASC").Find(&notes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลหมายเหตุไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": notes})
}

// POST /api/orders/:id/notes
func CreateOrderNote(c *gin.Context) {
	orderID := c.Param("id")
	userID, role, groupID := middleware.GetClaims(c)

	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ?", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการคำสั่ง"})
		return
	}
	if !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}

	var input struct {
		Content   string `json:"content" binding:"required"`
		IsPrivate bool   `json:"isPrivate"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณากรอกเนื้อหาหมายเหตุ"})
		return
	}

	content := strings.TrimSpace(input.Content)
	if content == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เนื้อหาหมายเหตุต้องไม่ว่าง"})
		return
	}
	if len([]rune(content)) > 2000 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อความยาวเกินไป (สูงสุด 2,000 ตัวอักษร)"})
		return
	}

	// The conversation with the agency is open only while staff are asking for more information.
	// Internal (private) notes are for OTEPC staff only and are not part of that conversation.
	if input.IsPrivate {
		if role == models.RoleAgency {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์สร้างหมายเหตุภายใน"})
			return
		}
	} else if order.Status != models.StatusRequestingInfo {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ช่องสนทนาเปิดเมื่อเจ้าหน้าที่ขอข้อมูลเพิ่มเติมเท่านั้น"})
		return
	}

	note := models.OrderNote{
		OrderID:   orderID,
		Content:   content,
		IsPrivate: input.IsPrivate,
		AuthorID:  userID,
	}

	if err := db.DB.Create(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกหมายเหตุไม่สำเร็จ"})
		return
	}

	notifyOrderNoteRecipients(&order, &note, userID, role)

	if err := db.DB.Preload("Author").First(&note, "id = ?", note.ID).Error; err != nil {
		c.JSON(http.StatusCreated, gin.H{"success": true, "data": gin.H{
			"id":        note.ID,
			"content":   note.Content,
			"isPrivate": note.IsPrivate,
			"authorId":  note.AuthorID,
			"createdAt": note.CreatedAt,
		}})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": note})
}

// DELETE /api/orders/:id/notes/:noteId
func DeleteOrderNote(c *gin.Context) {
	noteID := c.Param("noteId")
	orderID := c.Param("id")
	userID, role, _ := middleware.GetClaims(c)

	if !verifyOrderAccess(c, orderID) {
		return
	}

	var note models.OrderNote
	if err := db.DB.First(&note, "id = ? AND order_id = ?", noteID, orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบหมายเหตุ"})
		return
	}

	// Only author or admin can delete
	if note.AuthorID != userID && role != models.RoleAdmin {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ลบหมายเหตุนี้"})
		return
	}

	if err := db.DB.Delete(&note).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบหมายเหตุไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบหมายเหตุสำเร็จ"})
}

// notifyOrderNoteRecipients tells the other side of the conversation about a new message:
// the agency's users when staff write, the assigned staff (and whoever asked for the
// information) when the agency replies. Internal notes notify nobody.
func notifyOrderNoteRecipients(order *models.Order, note *models.OrderNote, authorID string, authorRole models.Role) {
	if note.IsPrivate {
		return
	}
	var recipients []string
	title := "มีข้อความใหม่จากเจ้าหน้าที่ ก.ค.ศ."
	if authorRole == models.RoleAgency {
		title = "หน่วยงานตอบกลับข้อความในรายการคำสั่ง"
		if order.AssignedToID != nil {
			recipients = append(recipients, *order.AssignedToID)
		}
		var requesterIDs []string
		if err := db.DB.Model(&models.OrderInfoRequest{}).
			Where("order_id = ?", order.ID).Order("created_at DESC").Limit(1).
			Pluck("requested_by_id", &requesterIDs).Error; err == nil {
			recipients = append(recipients, requesterIDs...)
		}
	} else {
		recipients = findAgencyUsers(order.UnitID)
	}

	unitName := order.Unit.UnitName
	if unitName == "" {
		unitName = "หน่วยงาน"
	}
	preview := []rune(note.Content)
	if len(preview) > 80 {
		preview = append(preview[:80], '…')
	}
	createAndPushNotifications(
		recipients,
		authorID,
		&order.ID,
		ws.EventStatusChanged,
		title,
		fmt.Sprintf("คำสั่ง %s (%s): %s", order.OrderCode, unitName, string(preview)),
		"info",
		"/orders/"+order.ID+"#order-notes-title",
	)
}
