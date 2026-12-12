package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"golang.org/x/crypto/bcrypt"
)

// ── Role Group Assignment ───────────────────────────────────────────

// PATCH /api/admin/roles/:id/permissions - Update menu mapping
func UpdateRolePermissions(c *gin.Context) {
	id := c.Param("id")
	var input struct {
		Permissions string `json:"permissions"` // JSON array of menu IDs
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid data"})
		return
	}

	if err := db.DB.Model(&models.RoleGroup{}).Where("id = ?", id).Update("permissions", input.Permissions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "update failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// ── Private API Client Management ───────────────────────────────────

type createClientInput struct {
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
	DaysValid   int    `json:"daysValid" binding:"required"`
}

// POST /api/admin/api-clients
func CreateAPIClient(c *gin.Context) {
	adminID, _, _ := middleware.GetClaims(c)
	var input createClientInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid input"})
		return
	}

	// Generate ClientID & Secret
	cid := generateRandomKey(16)
	secret := generateRandomKey(32) // Plain secret to show once
	secretHash, err := bcrypt.GenerateFromPassword([]byte(secret), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "failed to secure client secret"})
		return
	}

	client := models.APIClient{
		ClientID:    cid,
		SecretKey:   string(secretHash),
		Name:        input.Name,
		Description: input.Description,
		ExpiredAt:   time.Now().AddDate(0, 0, input.DaysValid),
		CreatedByID: adminID,
	}

	if err := db.DB.Create(&client).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "failed to create client"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success":   true,
		"clientId":  cid,
		"secretKey": secret, // SHOW ONLY ONCE
		"expiredAt": client.ExpiredAt,
	})
}

// GET /api/admin/api-clients
func GetAPIClients(c *gin.Context) {
	var clients []models.APIClient
	db.DB.Order("created_at DESC").Find(&clients)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": clients})
}

// DELETE /api/admin/api-clients/:id
func DeleteAPIClient(c *gin.Context) {
	id := c.Param("id")

	result := db.DB.Delete(&models.APIClient{}, "id = ?", id)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบ API Client ไม่สำเร็จ"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบ API Client"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบ API Client สำเร็จ"})
}

// PUT /api/admin/api-clients/:id
func UpdateAPIClient(c *gin.Context) {
	id := c.Param("id")

	var input struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		IsActive    *bool  `json:"isActive"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	// Check if client exists
	var client models.APIClient
	if err := db.DB.First(&client, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบ API Client"})
		return
	}

	// Build updates map
	updates := make(map[string]interface{})
	if input.Name != "" {
		updates["name"] = input.Name
	}
	if input.Description != "" {
		updates["description"] = input.Description
	}
	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
	}

	// Update
	if err := db.DB.Model(&client).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัพเดท API Client ไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "อัพเดท API Client สำเร็จ"})
}

// POST /api/admin/api-clients/:id/renew
func RenewAPIClient(c *gin.Context) {
	id := c.Param("id")

	var input struct {
		DaysValid int `json:"daysValid" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	if input.DaysValid < 1 || input.DaysValid > 3650 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "จำนวนวันต้องอยู่ระหว่าง 1-3650"})
		return
	}

	// Check if client exists
	var client models.APIClient
	if err := db.DB.First(&client, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบ API Client"})
		return
	}

	// Calculate new expiry date from current expiry
	newExpiry := client.ExpiredAt.AddDate(0, 0, input.DaysValid)

	// Update expiry date
	if err := db.DB.Model(&client).Update("expired_at", newExpiry).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ต่ออายุไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":   true,
		"message":   "ต่ออายุสำเร็จ",
		"expiredAt": newExpiry,
	})
}

func generateRandomKey(length int) string {
	b := make([]byte, length)
	if _, err := rand.Read(b); err != nil {
		return ""
	}
	return hex.EncodeToString(b)
}
