package handlers

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

type submitFeedbackInput struct {
	Message  string `json:"message" binding:"required"`
	Page     string `json:"page"`
	Category string `json:"category"`
}

// POST /api/feedback
func SubmitFeedback(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)

	var input submitFeedbackInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณากรอกข้อความข้อเสนอแนะ"})
		return
	}

	message := strings.TrimSpace(input.Message)
	if message == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อความข้อเสนอแนะต้องไม่ว่าง"})
		return
	}

	if len([]rune(message)) > 1000 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อความยาวเกินไป (สูงสุด 1000 ตัวอักษร)"})
		return
	}

	category := strings.TrimSpace(input.Category)
	page := strings.TrimSpace(input.Page)

	details := "message=" + message
	if page != "" {
		details += " | page=" + page
	}
	if category != "" {
		details += " | category=" + category
	}

	if err := db.DB.Create(&models.Log{
		UserID:  strPtr(userID),
		Action:  "USER_FEEDBACK",
		Details: strPtr(details),
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกข้อเสนอแนะไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"success": true, "message": "รับข้อเสนอแนะเรียบร้อย"})
}

type feedbackItem struct {
	ID        string `json:"id"`
	UserID    string `json:"userId"`
	UserName  string `json:"userName"`
	UserRole  string `json:"userRole"`
	Message   string `json:"message"`
	Page      string `json:"page"`
	Category  string `json:"category"`
	CreatedAt string `json:"createdAt"`
}

// GET /api/feedback
func ListFeedback(c *gin.Context) {
	limit := 100
	if raw := strings.TrimSpace(c.Query("limit")); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 && n <= 300 {
			limit = n
		}
	}

	search := strings.TrimSpace(c.Query("search"))

	query := db.DB.Model(&models.Log{}).
		Preload("User").
		Where("action = ?", "USER_FEEDBACK")

	if search != "" {
		like := "%" + search + "%"
		query = query.Joins("LEFT JOIN users ON users.id = logs.user_id").
			Where("logs.details ILIKE ? OR users.fullname ILIKE ? OR users.username ILIKE ?", like, like, like)
	}

	var logs []models.Log
	if err := query.Order("logs.created_at DESC").Limit(limit).Find(&logs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลข้อเสนอแนะไม่สำเร็จ"})
		return
	}

	items := make([]feedbackItem, 0, len(logs))
	for _, l := range logs {
		msg, page, category := parseFeedbackDetails(l.Details)
		userIDStr := ""
		if l.UserID != nil {
			userIDStr = *l.UserID
		}
		items = append(items, feedbackItem{
			ID:        l.ID,
			UserID:    userIDStr,
			UserName:  l.User.Fullname,
			UserRole:  string(l.User.Role),
			Message:   msg,
			Page:      page,
			Category:  category,
			CreatedAt: l.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
		})
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// DELETE /api/feedback/:id
func DeleteFeedback(c *gin.Context) {
	id := c.Param("id")

	// Only delete feedback logs (USER_FEEDBACK action)
	result := db.DB.Where("id = ? AND action = ?", id, "USER_FEEDBACK").Delete(&models.Log{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบข้อเสนอแนะไม่สำเร็จ"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อเสนอแนะ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบข้อเสนอแนะสำเร็จ"})
}

// PUT /api/feedback/:id
func UpdateFeedback(c *gin.Context) {
	id := c.Param("id")

	var input struct {
		Status    string `json:"status"`
		AdminNote string `json:"adminNote"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	// Validate status
	validStatuses := map[string]bool{
		"new": true, "read": true, "resolved": true, "archived": true,
	}
	if input.Status != "" && !validStatuses[input.Status] {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "สถานะไม่ถูกต้อง"})
		return
	}

	// Get existing feedback
	var log models.Log
	if err := db.DB.Where("id = ? AND action = ?", id, "USER_FEEDBACK").First(&log).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อเสนอแนะ"})
		return
	}

	// Parse existing details
	msg, page, category := parseFeedbackDetails(log.Details)

	// Rebuild details with new status and admin note
	newDetails := "message=" + msg
	if page != "" {
		newDetails += " | page=" + page
	}
	if category != "" {
		newDetails += " | category=" + category
	}
	if input.Status != "" {
		newDetails += " | status=" + input.Status
	}
	if input.AdminNote != "" {
		newDetails += " | adminNote=" + input.AdminNote
	}

	// Update
	if err := db.DB.Model(&log).Update("details", newDetails).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัพเดทข้อเสนอแนะไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "อัพเดทข้อเสนอแนะสำเร็จ"})
}

func parseFeedbackDetails(details *string) (message, page, category string) {
	if details == nil {
		return "", "", ""
	}

	raw := strings.TrimSpace(*details)
	if raw == "" {
		return "", "", ""
	}

	parts := strings.Split(raw, " | ")
	for _, p := range parts {
		p = strings.TrimSpace(p)
		switch {
		case strings.HasPrefix(p, "message="):
			message = strings.TrimPrefix(p, "message=")
		case strings.HasPrefix(p, "page="):
			page = strings.TrimPrefix(p, "page=")
		case strings.HasPrefix(p, "category="):
			category = strings.TrimPrefix(p, "category=")
		}
	}

	if message == "" {
		message = raw
	}

	return message, page, category
}
