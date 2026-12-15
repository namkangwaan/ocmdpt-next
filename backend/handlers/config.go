package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
)

// GET /api/config/agencies
func ListAgencies(c *gin.Context) {
	_, role, groupID := middleware.GetClaims(c)
	scope := c.Query("scope")
	query := db.DB.Model(&models.Agency{}).Preload("Group")

	// Add search functionality
	if search := c.Query("search"); search != "" {
		like := "%" + search + "%"
		query = query.Where("unit_name ILIKE ? OR affiliation_code ILIKE ? OR short_name ILIKE ?", like, like, like)
	}

	if scope == "profile" {
		// Profile affiliation selector includes all active agencies (including สำนักงาน ก.ค.ศ.)
	} else {
		// Order creation & staff-agency mapping exclude internal OTEPC agency
		query = query.Where("parent_affiliation != ?", "OTEPC")

		// CLERK/HEAD/STAFF: auto-scope to their own group
		switch role {
		case models.RoleClerk, models.RoleHead, models.RoleStaff:
			if groupID != nil {
				query = query.Where("group_id = ?", *groupID)
			}
		default: // ADMIN, DIRECTOR, AGENCY: allow optional groupId filter
			if g := c.Query("groupId"); g != "" {
				query = query.Where("group_id = ?", g)
			}
		}
	}

	var agencies []models.Agency
	if err := query.Order("unit_name ASC").Find(&agencies).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": agencies})
}

// GET /api/admin/agencies - Admin only version with full access
func ListAgenciesAdmin(c *gin.Context) {
	query := db.DB.Model(&models.Agency{}).Preload("Group")

	// Add search functionality
	if search := c.Query("search"); search != "" {
		like := "%" + search + "%"
		query = query.Where("unit_name ILIKE ? OR affiliation_code ILIKE ? OR short_name ILIKE ?", like, like, like)
	}

	// Optional group filter
	if g := c.Query("groupId"); g != "" {
		query = query.Where("group_id = ?", g)
	}

	var agencies []models.Agency
	if err := query.Order("unit_name ASC").Find(&agencies).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": agencies})
}

// GET /api/config/groups — แสดงเฉพาะกลุ่มที่ is_deleted = null
func ListGroups(c *gin.Context) {
	var groups []models.Group
	if err := db.DB.Where("is_deleted IS NULL").Order("group_name ASC").Find(&groups).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": groups})
}

// ── Agency Management ────────────────────────────────────────────────

func CreateAgency(c *gin.Context) {
	var input models.Agency
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid data"})
		return
	}
	if err := db.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "creation failed"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": input})
}

func UpdateAgency(c *gin.Context) {
	id := c.Param("id")
	var input models.Agency
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid data"})
		return
	}
	db.DB.Model(&models.Agency{}).Where("id = ?", id).Updates(input)
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func DeleteAgency(c *gin.Context) {
	id := c.Param("id")
	callerID, _, _ := middleware.GetClaims(c)
	db.DB.Model(&models.Agency{}).Where("id = ?", id).Update("deleted_by_id", callerID)
	db.DB.Delete(&models.Agency{}, "id = ?", id)
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// ── Group Management ─────────────────────────────────────────────────

func CreateGroup(c *gin.Context) {
	var input models.Group
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid data"})
		return
	}
	if err := db.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "creation failed"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": input})
}

func UpdateGroup(c *gin.Context) {
	id := c.Param("id")
	var input models.Group
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "invalid data"})
		return
	}
	db.DB.Model(&models.Group{}).Where("id = ?", id).Updates(input)
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func DeleteGroup(c *gin.Context) {
	id := c.Param("id")
	callerID, _, _ := middleware.GetClaims(c)
	// ตั้ง is_deleted = userID เพื่อบันทึกว่าใครลบ (ไม่ใช้ GORM soft-delete)
	if err := db.DB.Model(&models.Group{}).Where("id = ?", id).Update("is_deleted", callerID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// POST /api/admin/groups/agent-cleanup
// Agent ทำเครื่องหมาย is_deleted = "AGENT" สำหรับกลุ่มที่ไม่อยู่ในรายชื่อที่กำหนด
func AgentCleanupGroups(c *gin.Context) {
	keepNames := []string{"กลุ่ม 1", "กลุ่ม 2", "กลุ่ม 3", "กลุ่ม 4", "กลุ่มเทคโนฯ"}
	result := db.DB.Model(&models.Group{}).
		Where("group_name NOT IN ? AND is_deleted IS NULL", keepNames).
		Update("is_deleted", "AGENT")
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ล้างข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success":  true,
		"message":  "ล้างข้อมูลโดย Agent สำเร็จ",
		"affected": result.RowsAffected,
	})
}

// BulkAssignAgenciesRequest represents the request body for bulk assignment
type BulkAssignAgenciesRequest struct {
	AgencyIDs []string `json:"agencyIds"` // Agency IDs to apply the changes to
	GroupID   string   `json:"groupId"`   // Single group ID to assign/unassign
	Action    string   `json:"action"`    // "assign" or "unassign"
}

// POST /api/admin/agencies/bulk-assign
func BulkAssignAgencies(c *gin.Context) {
	var req BulkAssignAgenciesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	if len(req.AgencyIDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาเลือกหน่วยงาน"})
		return
	}

	if req.GroupID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุกลุ่ม"})
		return
	}

	tx := db.DB.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	changedCount := 0

	switch req.Action {
	case "assign":
		// Assign agencies to group
		for _, agencyID := range req.AgencyIDs {
			result := tx.Model(&models.Agency{}).Where("id = ? AND (group_id IS NULL OR group_id != ?)", agencyID, req.GroupID).Update("group_id", req.GroupID)
			if result.Error != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถบันทึกข้อมูลได้"})
				return
			}
			changedCount += int(result.RowsAffected)
		}
	case "unassign":
		// Remove agencies from group
		for _, agencyID := range req.AgencyIDs {
			result := tx.Model(&models.Agency{}).Where("id = ? AND group_id = ?", agencyID, req.GroupID).Update("group_id", nil)
			if result.Error != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถลบข้อมูลได้"})
				return
			}
			changedCount += int(result.RowsAffected)
		}
	default:
		tx.Rollback()
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "การดำเนินการไม่ถูกต้อง (assign/unassign)"})
		return
	}

	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถบันทึกข้อมูลได้"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "บันทึกการเปลี่ยนแปลงสำเร็จ",
		"changed": changedCount,
	})
}

// BulkAssignUsersRequest represents the request body for bulk user assignment
type BulkAssignUsersRequest struct {
	UserIDs []string `json:"userIds"` // User IDs to apply the changes to
	GroupID string   `json:"groupId"` // Single group ID to assign/unassign
	Action  string   `json:"action"`  // "assign" or "unassign"
}

// POST /api/admin/users/bulk-assign
func BulkAssignUsers(c *gin.Context) {
	var req BulkAssignUsersRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	if len(req.UserIDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาเลือกผู้ใช้งาน"})
		return
	}

	if req.GroupID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุกลุ่ม"})
		return
	}

	tx := db.DB.Begin()
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	changedCount := 0

	switch req.Action {
	case "assign":
		// Enforce CLERK limit (max 1 active CLERK per group, except Group 3)
		if !isGroup3ID(tx, &req.GroupID) {
			var incomingClerks int64
			if err := tx.Model(&models.User{}).
				Where("id IN ? AND role = ? AND is_active = ? AND deleted_at IS NULL AND (group_id IS NULL OR group_id != ?)",
					req.UserIDs, models.RoleClerk, true, req.GroupID).
				Count(&incomingClerks).Error; err != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถตรวจสอบสิทธิ์ได้"})
				return
			}
			if incomingClerks > 0 {
				var existingClerks int64
				if err := tx.Model(&models.User{}).
					Where("group_id = ? AND role = ? AND is_active = ? AND deleted_at IS NULL", req.GroupID, models.RoleClerk, true).
					Count(&existingClerks).Error; err != nil {
					tx.Rollback()
					c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถตรวจสอบสิทธิ์ได้"})
					return
				}
				if existingClerks+incomingClerks > 1 {
					tx.Rollback()
					c.JSON(http.StatusConflict, gin.H{"success": false, "message": "กลุ่มงานนี้มีเจ้าหน้าที่ธุรการ (CLERK) อยู่แล้ว (อนุญาตกลุ่มละ 1 คน ยกเว้นกลุ่มงานที่ 3)"})
					return
				}
			}
		}

		// Assign users to group
		for _, userID := range req.UserIDs {
			result := tx.Model(&models.User{}).Where("id = ? AND (group_id IS NULL OR group_id != ?)", userID, req.GroupID).Update("group_id", req.GroupID)
			if result.Error != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถบันทึกข้อมูลได้"})
				return
			}
			changedCount += int(result.RowsAffected)
		}
	case "unassign":
		// Remove users from group
		for _, userID := range req.UserIDs {
			result := tx.Model(&models.User{}).Where("id = ? AND group_id = ?", userID, req.GroupID).Update("group_id", nil)
			if result.Error != nil {
				tx.Rollback()
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถลบข้อมูลได้"})
				return
			}
			changedCount += int(result.RowsAffected)
		}
	default:
		tx.Rollback()
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "การดำเนินการไม่ถูกต้อง (assign/unassign)"})
		return
	}

	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถบันทึกข้อมูลได้"})
		return
	}

	for _, uid := range req.UserIDs {
		ws.EmitToUser(uid, ws.EventUserUpdated, gin.H{"userId": uid})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "บันทึกการเปลี่ยนแปลงสำเร็จ",
		"changed": changedCount,
	})
}

// GET /api/config/statuses
func ListStatuses(c *gin.Context) {
	type statusItem struct {
		Value string `json:"value"`
		Label string `json:"label"`
	}

	order := []models.OrderStatus{
		models.StatusReceived,
		models.StatusAuditing,
		models.StatusAuditFinished,
		models.StatusRequestingInfo,
		models.StatusInfoReceived,
		models.StatusWaitingApproval,
		models.StatusProposed,
	}

	items := make([]statusItem, 0, len(order))
	for _, s := range order {
		items = append(items, statusItem{
			Value: string(s),
			Label: models.StatusLabels[s],
		})
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}
