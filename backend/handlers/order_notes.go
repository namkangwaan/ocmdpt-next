package handlers

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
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
	userID, _, _ := middleware.GetClaims(c)

	if !verifyOrderAccess(c, orderID) {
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
