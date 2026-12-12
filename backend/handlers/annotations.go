package handlers

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

// canAccessAnnotationOrder authorizes access to an annotation through the order it belongs to.
// Annotations without an order can only be handled by ADMIN. It writes the error response
// itself and returns false when access is denied.
func canAccessAnnotationOrder(c *gin.Context, orderID string) bool {
	if orderID == "" {
		_, role, _ := middleware.GetClaims(c)
		if role == models.RoleAdmin {
			return true
		}
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึง"})
		return false
	}
	return verifyOrderAccess(c, orderID)
}

// canViewAnnotationOrder is the silent variant of canAccessAnnotationOrder: it never writes a
// response, so callers can filter a list instead of failing the whole request.
func canViewAnnotationOrder(c *gin.Context, orderID string) bool {
	userID, role, groupID := middleware.GetClaims(c)
	if orderID == "" {
		return role == models.RoleAdmin
	}
	var order models.Order
	if err := db.DB.First(&order, "id = ?", orderID).Error; err != nil {
		return false
	}
	return orderAccessDenial(c, &order, userID, role, groupID) == ""
}

// orderOwnsFileToken reports whether fileToken is a file of the order: its main file, an
// attachment, a version-history entry, or an info-request response attachment.
func orderOwnsFileToken(orderID, fileToken string) bool {
	var order models.Order
	if err := db.DB.Select("id", "main_file_token", "attachment_tokens").
		First(&order, "id = ?", orderID).Error; err != nil {
		return false
	}
	if order.MainFileToken != nil && *order.MainFileToken == fileToken {
		return true
	}
	for _, t := range order.AttachmentTokens {
		if t == fileToken {
			return true
		}
	}

	var logCount int64
	if err := db.DB.Model(&models.FileLog{}).
		Where("order_id = ? AND file_token = ?", orderID, fileToken).Count(&logCount).Error; err == nil && logCount > 0 {
		return true
	}

	needle, err := json.Marshal([]string{fileToken})
	if err != nil {
		return false
	}
	var reqCount int64
	if err := db.DB.Model(&models.OrderInfoRequest{}).
		Where("order_id = ? AND response_attachment_tokens @> ?::jsonb", orderID, string(needle)).
		Count(&reqCount).Error; err == nil && reqCount > 0 {
		return true
	}
	return false
}

// GET /api/annotations/:fileToken
// Returns only the annotations whose order the caller may access.
func GetAnnotations(c *gin.Context) {
	fileToken := c.Param("fileToken")
	var annotations []models.Annotation
	if err := db.DB.Where("file_token = ?", fileToken).Find(&annotations).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลคำอธิบายประกอบไม่สำเร็จ"})
		return
	}

	allowed := make(map[string]bool)
	visible := make([]models.Annotation, 0, len(annotations))
	for _, a := range annotations {
		ok, seen := allowed[a.OrderID]
		if !seen {
			ok = canViewAnnotationOrder(c, a.OrderID)
			allowed[a.OrderID] = ok
		}
		if ok {
			visible = append(visible, a)
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": visible})
}

// POST /api/annotations
func SaveAnnotation(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)

	// Bind only the fields a client may set (never ID / CreatedBy / timestamps).
	var in struct {
		OrderID   string `json:"orderId" binding:"required"`
		FileToken string `json:"fileToken" binding:"required"`
		Page      int    `json:"page"`
		Type      string `json:"type"`
		Content   string `json:"content"`
		Data      string `json:"data"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	in.OrderID = strings.TrimSpace(in.OrderID)
	if !canAccessAnnotationOrder(c, in.OrderID) {
		return
	}
	// The file must belong to the order, otherwise an annotation could be planted on any file.
	if !orderOwnsFileToken(in.OrderID, in.FileToken) {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไฟล์ไม่ได้อยู่ในคำสั่งนี้"})
		return
	}

	input := models.Annotation{
		OrderID:   in.OrderID,
		FileToken: in.FileToken,
		Page:      in.Page,
		Type:      in.Type,
		Content:   in.Content,
		Data:      in.Data,
		CreatedBy: userID,
	}
	if err := db.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกคำอธิบายประกอบไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"success": true, "data": input})
}

// DELETE /api/annotations/:id
func DeleteAnnotation(c *gin.Context) {
	userID, role, _ := middleware.GetClaims(c)
	id := c.Param("id")

	var annotation models.Annotation
	if err := db.DB.First(&annotation, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อมูล"})
		return
	}

	if !canAccessAnnotationOrder(c, annotation.OrderID) {
		return
	}
	// Only the author or an admin may delete
	if annotation.CreatedBy != userID && role != models.RoleAdmin {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ลบ"})
		return
	}

	if err := db.DB.Delete(&annotation).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}
