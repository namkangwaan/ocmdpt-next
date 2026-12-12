package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

type pdpaLogInput struct {
	TargetID string `json:"targetId" binding:"required"` // The ID of the person being viewed
	OrderID  string `json:"orderId" binding:"required"`
	Reason   string `json:"reason"`
}

// POST /api/pdpa/log-view
func LogPDPAView(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	var input pdpaLogInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid input"})
		return
	}

	// Create a specialized Audit Log for PII viewing
	logEntry := models.Log{
		UserID:    strPtr(userID),
		Action:    "PII_VIEWED",
		Path:      "/api/pdpa/log-view",
		Method:    "POST",
		Status:    http.StatusOK,
		IP:        c.ClientIP(),
		UserAgent: c.Request.UserAgent(),
		Request:   "Viewed PII for target: " + input.TargetID + " in Order: " + input.OrderID,
		TraceID:   c.GetString("TraceID"),
	}

	db.DB.Create(&logEntry)

	c.JSON(http.StatusOK, gin.H{"success": true})
}
