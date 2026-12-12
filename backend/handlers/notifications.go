package handlers

import (
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
	"gorm.io/gorm"
)

type subscribeInput struct {
	Endpoint string `json:"endpoint" binding:"required"`
	Keys     struct {
		P256dh string `json:"p256dh" binding:"required"`
		Auth   string `json:"auth" binding:"required"`
	} `json:"keys" binding:"required"`
}

// POST /api/notifications/subscribe
func SubscribePush(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	var input subscribeInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid subscription data"})
		return
	}

	sub := models.PushSubscription{
		UserID:   userID,
		Endpoint: input.Endpoint,
		P256dh:   input.Keys.P256dh,
		Auth:     input.Keys.Auth,
	}

	if err := db.DB.Where(models.PushSubscription{Endpoint: input.Endpoint}).
		Assign(models.PushSubscription{UserID: userID, P256dh: input.Keys.P256dh, Auth: input.Keys.Auth}).
		FirstOrCreate(&sub).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "failed to save subscription"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true})
}

// GET /api/notifications
func ListNotifications(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	limit := 30
	if raw := c.Query("limit"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 && n <= 50 {
			limit = n
		}
	}

	var items []models.Notification
	if err := db.DB.Where("user_id = ? AND deleted_at IS NULL", userID).
		Order("created_at DESC").
		Limit(limit).
		Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงการแจ้งเตือนไม่สำเร็จ"})
		return
	}

	var unreadCount int64
	if err := db.DB.Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ? AND deleted_at IS NULL", userID, false).
		Count(&unreadCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "นับการแจ้งเตือนที่ยังไม่อ่านไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"items":       items,
			"unreadCount": unreadCount,
		},
	})
}

// PATCH /api/notifications/:id/read
func MarkNotificationRead(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	id := c.Param("id")
	now := time.Now()
	res := db.DB.Model(&models.Notification{}).
		Where("id = ? AND user_id = ? AND deleted_at IS NULL", id, userID).
		Updates(map[string]any{"is_read": true, "read_at": &now})
	if res.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตสถานะการอ่านไม่สำเร็จ"})
		return
	}
	if res.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบการแจ้งเตือน"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// PATCH /api/notifications/read-all
func MarkAllNotificationsRead(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	now := time.Now()
	if err := db.DB.Model(&models.Notification{}).
		Where("user_id = ? AND is_read = ? AND deleted_at IS NULL", userID, false).
		Updates(map[string]any{"is_read": true, "read_at": &now}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตสถานะการอ่านทั้งหมดไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// DELETE /api/notifications — soft-delete all notifications belonging to caller
func ClearNotifications(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.Notification{}).
			Where("user_id = ? AND deleted_at IS NULL", userID).
			Update("deleted_by_id", userID).Error; err != nil {
			return err
		}
		return tx.Delete(&models.Notification{}, "user_id = ? AND deleted_at IS NULL", userID).Error
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ล้างการแจ้งเตือนไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// ── Post-Commit Notification Dispatcher Helpers ───────────────────────

func isHeadAssignGroup(groupID *string) bool {
	if groupID == nil || *groupID == "" {
		return false
	}
	var grp models.Group
	if err := db.DB.Select("assignment_mode").Where("id = ? AND deleted_at IS NULL", *groupID).First(&grp).Error; err != nil {
		return false
	}
	return grp.AssignmentMode == "HEAD_ASSIGN"
}

func findAgencyStaffByRole(agencyID string, role models.Role) []string {
	if agencyID == "" {
		return nil
	}
	var ids []string
	err := db.DB.Table("staff_agencies").
		Select("staff_agencies.user_id").
		Joins("JOIN users ON users.id = staff_agencies.user_id").
		Where("staff_agencies.agency_id = ? AND staff_agencies.deleted_at IS NULL AND users.role = ? AND users.is_active = ? AND users.deleted_at IS NULL", agencyID, role, true).
		Order("staff_agencies.created_at ASC").
		Pluck("staff_agencies.user_id", &ids).Error
	if err != nil {
		log.Printf("findAgencyStaffByRole error: %v", err)
		return nil
	}
	return ids
}

func findGroupUsersByRole(groupID *string, role models.Role) []string {
	if groupID == nil || *groupID == "" {
		return nil
	}
	var ids []string
	err := db.DB.Model(&models.User{}).
		Where("group_id = ? AND role = ? AND is_active = ? AND deleted_at IS NULL", *groupID, role, true).
		Order("created_at ASC").
		Pluck("id", &ids).Error
	if err != nil {
		log.Printf("findGroupUsersByRole error: %v", err)
		return nil
	}
	return ids
}

func findAgencyUsers(agencyID string) []string {
	if agencyID == "" {
		return nil
	}
	var ids []string
	err := db.DB.Model(&models.User{}).
		Where("agency_id = ? AND role = ? AND is_active = ? AND deleted_at IS NULL", agencyID, models.RoleAgency, true).
		Pluck("id", &ids).Error
	if err != nil {
		log.Printf("findAgencyUsers error: %v", err)
		return nil
	}
	return ids
}

func findDirectorUsers() []string {
	var ids []string
	err := db.DB.Model(&models.User{}).
		Where("role = ? AND is_active = ? AND deleted_at IS NULL", models.RoleDirector, true).
		Pluck("id", &ids).Error
	if err != nil {
		log.Printf("findDirectorUsers error: %v", err)
		return nil
	}
	return ids
}

func createAndPushNotifications(
	userIDs []string,
	excludeUserID string,
	orderID *string,
	eventType, title, message, notifType, link string,
) {
	if len(userIDs) == 0 {
		return
	}
	seen := make(map[string]struct{}, len(userIDs))
	for _, uid := range userIDs {
		if uid == "" || uid == excludeUserID {
			continue
		}
		if _, exists := seen[uid]; exists {
			continue
		}
		seen[uid] = struct{}{}

		n := models.Notification{
			UserID:    uid,
			OrderID:   orderID,
			EventType: eventType,
			Title:     title,
			Message:   message,
			Type:      notifType,
			Link:      link,
		}
		if err := db.DB.Create(&n).Error; err != nil {
			log.Printf("create notification failed for user %s: %v", uid, err)
			continue
		}
		ws.EmitToUser(uid, ws.EventNotificationNew, n)
	}
}
