package handlers

import (
	"gorm.io/gorm"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

// ListTemplates godoc
func ListTemplates(c *gin.Context) {
	var templates []models.DocumentTemplate
	db.DB.Order("created_at DESC").Find(&templates)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": templates})
}

type uploadTemplateInput struct {
	Name        string `form:"name" binding:"required"`
	Type        string `form:"type" binding:"required"`
	Description string `form:"description"`
}

// CreateTemplate godoc (Using existing file upload logic internally or via token)
func CreateTemplate(c *gin.Context) {
	adminID, _, _ := middleware.GetClaims(c)
	var input uploadTemplateInput
	if err := c.ShouldBind(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid input"})
		return
	}

	fileToken := c.PostForm("fileToken") // Expecting frontend to upload file first
	if fileToken == "" {
		c.JSON(http.StatusBadRequest, gin.H{"message": "file token is required"})
		return
	}

	template := models.DocumentTemplate{
		Name:        input.Name,
		Type:        input.Type,
		Description: input.Description,
		FileToken:   fileToken,
		CreatedBy:   adminID,
	}

	if err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := lockUploads(tx, []string{fileToken}); err != nil {
			return err
		}
		return tx.Create(&template).Error
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "failed to save template"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"success": true, "data": template})
}

// DeleteTemplate godoc
func DeleteTemplate(c *gin.Context) {
	id := c.Param("id")
	result := db.DB.Delete(&models.DocumentTemplate{}, "id = ?", id)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบเทมเพลตไม่สำเร็จ"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบเทมเพลต"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบเทมเพลตสำเร็จ"})
}

// PUT /api/admin/templates/:id
func UpdateTemplate(c *gin.Context) {
	id := c.Param("id")

	var input struct {
		Name        string `json:"name"`
		Type        string `json:"type"`
		Description string `json:"description"`
		FileToken   string `json:"fileToken"`
		IsActive    *bool  `json:"isActive"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	// Check if template exists
	var template models.DocumentTemplate
	if err := db.DB.First(&template, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบเทมเพลต"})
		return
	}

	// Build updates map
	updates := make(map[string]interface{})
	if input.Name != "" {
		updates["name"] = input.Name
	}
	if input.Type != "" {
		updates["type"] = input.Type
	}
	if input.Description != "" {
		updates["description"] = input.Description
	}
	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
	}

	// If new file uploaded, increment version
	if input.FileToken != "" {
		updates["file_token"] = input.FileToken
		// Increment version
		db.DB.Model(&template).UpdateColumn("version", template.Version+1)
	}

	// Update
	if err := db.DB.Model(&template).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัพเดทเทมเพลตไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "อัพเดทเทมเพลตสำเร็จ"})
}
