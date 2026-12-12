package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
)

var allowedSettingKeys = map[string]bool{
	"site.name":                true,
	"site.year":                true,
	"site.organization":        true,
	"sla.near_due_days":        true,
	"sla.overdue_enabled":      true,
	"notify.email_enabled":     true,
	"notify.email_from":        true,
	"notify.email_host":        true,
	"notify.email_port":        true,
	"notify.email_password":    true,
	"security.session_minutes": true,
}

// GET /api/admin/settings
func GetSettings(c *gin.Context) {
	var settings []models.Setting
	if err := db.DB.Find(&settings).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}

	// Convert to map for easy frontend consumption
	// Mask credential fields — never send secrets back to client
	sensitiveKeys := map[string]bool{
		"notify.email_password": true,
	}
	result := make(map[string]string)
	for _, s := range settings {
		if sensitiveKeys[s.Key] && s.Value != "" {
			result[s.Key] = "••••••••"
		} else {
			result[s.Key] = s.Value
		}
	}

	// Inject defaults for any missing keys
	defaults := map[string]string{
		"site.name":                "oCMD Platform",
		"site.year":                "2568",
		"site.organization":        "สำนักงาน ก.ค.ศ.",
		"sla.near_due_days":        "7",
		"sla.overdue_enabled":      "true",
		"notify.email_enabled":     "false",
		"notify.email_from":        "",
		"notify.email_host":        "",
		"notify.email_port":        "587",
		"notify.email_password":    "",
		"security.session_minutes": "60",
	}
	for k, v := range defaults {
		if _, exists := result[k]; !exists {
			result[k] = v
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": result})
}

// PUT /api/admin/settings
func UpdateSettings(c *gin.Context) {
	var input map[string]string
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	for key, value := range input {
		if !allowedSettingKeys[key] {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "คีย์ไม่อนุญาต: " + key})
			return
		}
		setting := models.Setting{Key: key, Value: value}
		if err := db.DB.Save(&setting).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกการตั้งค่าไม่สำเร็จ"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "บันทึกการตั้งค่าสำเร็จ"})
}
