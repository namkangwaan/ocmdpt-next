package handlers

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
)

const menuPermissionsSettingKey = "menu_permissions"

var validPermissionRoles = map[models.Role]bool{
	models.RoleAdmin:    true,
	models.RoleDirector: true,
	models.RoleHead:     true,
	models.RoleStaff:    true,
	models.RoleClerk:    true,
	models.RoleAgency:   true,
}

// DefaultMenuPermissions returns the default RBAC menu matrix matching AppShell.
func DefaultMenuPermissions() map[string][]string {
	return map[string][]string{
		"dashboard":      {"ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"},
		"new_order":      {"CLERK", "ADMIN", "HEAD", "AGENCY"},
		"assignments":    {"ADMIN", "HEAD"},
		"tasks":          {"STAFF", "ADMIN"},
		"orders":         {"ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"},
		"progress":       {"ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF"},
		"summary":        {"ADMIN", "DIRECTOR", "HEAD"},
		"monthly_survey": {"ADMIN", "DIRECTOR", "HEAD", "STAFF"},
		"users":          {"ADMIN", "HEAD", "STAFF"},
		"system":         {"ADMIN"},
		"feedback":       {"ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"},
		"profile":        {"ADMIN", "DIRECTOR", "HEAD", "CLERK", "STAFF", "AGENCY"},
	}
}

func loadMenuPermissionsMatrix() map[string][]string {
	matrix := DefaultMenuPermissions()
	if db.DB == nil {
		return matrix
	}

	var setting models.Setting
	if err := db.DB.Where("key = ?", menuPermissionsSettingKey).First(&setting).Error; err != nil || strings.TrimSpace(setting.Value) == "" {
		return matrix
	}

	var saved map[string][]string
	if err := json.Unmarshal([]byte(setting.Value), &saved); err != nil || saved == nil {
		return matrix
	}

	for menuID, roles := range saved {
		if _, known := matrix[menuID]; !known {
			continue
		}
		clean := make([]string, 0, len(roles))
		seen := make(map[string]bool, len(roles))
		for _, r := range roles {
			role := models.Role(strings.ToUpper(strings.TrimSpace(r)))
			if validPermissionRoles[role] && !seen[string(role)] {
				seen[string(role)] = true
				clean = append(clean, string(role))
			}
		}
		matrix[menuID] = clean
	}

	// Ensure ADMIN always retains access to system settings so admin cannot lock itself out.
	hasAdminSystem := false
	for _, r := range matrix["system"] {
		if r == string(models.RoleAdmin) {
			hasAdminSystem = true
			break
		}
	}
	if !hasAdminSystem {
		matrix["system"] = append([]string{string(models.RoleAdmin)}, matrix["system"]...)
	}

	return matrix
}

// GetMenuPermissions returns the active menu permission matrix for authenticated users.
func GetMenuPermissions(c *gin.Context) {
	matrix := loadMenuPermissionsMatrix()
	c.JSON(http.StatusOK, gin.H{"success": true, "data": matrix})
}

// UpdateMenuPermissions saves the menu permission matrix and broadcasts a live reload event.
func UpdateMenuPermissions(c *gin.Context) {
	callerID, _, _ := middleware.GetClaims(c)
	var input struct {
		Permissions map[string][]string `json:"permissions" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลสิทธิ์เมนูไม่ถูกต้อง"})
		return
	}

	defaults := DefaultMenuPermissions()
	sanitized := make(map[string][]string, len(defaults))
	for menuID, defaultRoles := range defaults {
		incoming, exists := input.Permissions[menuID]
		if !exists {
			sanitized[menuID] = defaultRoles
			continue
		}
		clean := make([]string, 0, len(incoming))
		seen := make(map[string]bool, len(incoming))
		for _, r := range incoming {
			role := models.Role(strings.ToUpper(strings.TrimSpace(r)))
			if validPermissionRoles[role] && !seen[string(role)] {
				seen[string(role)] = true
				clean = append(clean, string(role))
			}
		}
		sanitized[menuID] = clean
	}

	// Prevent ADMIN lockout from system settings.
	hasAdminSystem := false
	for _, r := range sanitized["system"] {
		if r == string(models.RoleAdmin) {
			hasAdminSystem = true
			break
		}
	}
	if !hasAdminSystem {
		sanitized["system"] = append([]string{string(models.RoleAdmin)}, sanitized["system"]...)
	}

	rawJSON, err := json.Marshal(sanitized)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถแปลงข้อมูลสิทธิ์ได้"})
		return
	}

	setting := models.Setting{
		Key:       menuPermissionsSettingKey,
		Value:     string(rawJSON),
		UpdatedAt: time.Now(),
	}
	if err := db.DB.Save(&setting).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกสิทธิ์เมนูไม่สำเร็จ"})
		return
	}

	db.DB.Create(&models.Log{
		UserID:  strPtr(callerID),
		Action:  "MENU_PERMISSIONS_UPDATED",
		Details: strPtr("menu_permissions updated"),
	})

	ws.EmitToAll(ws.EventPermissionsUpdated, gin.H{
		"updatedAt": setting.UpdatedAt.Format(time.RFC3339),
	})

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "บันทึกการตั้งค่าสิทธิ์เมนูเรียบร้อยแล้ว",
		"data":    sanitized,
	})
}
