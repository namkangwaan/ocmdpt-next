package handlers

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
	"gorm.io/gorm"
)

type assignInput struct {
	OrderID string `json:"orderId" binding:"required"`
	StaffID string `json:"staffId" binding:"required"`
}

// GET /api/tasks — staff's own assigned orders plus unassigned group orders (view-only)
func GetMyTasks(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	base := db.DB
	if role == models.RoleHead {
		base = base.Where("orders.unit_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL)", groupID)
	}
	var orders []models.Order
	err := base.
		Preload("Unit").
		Preload("Unit.Group").
		Preload("AssignedTo").
		Preload("StatusHistory", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("created_at DESC").Limit(1)
		}).
		Where("assigned_to_id = ? AND deleted_at IS NULL", userID).
		Order("updated_at DESC").
		Find(&orders).Error

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}

	unassigned := []models.Order{}
	if groupID != nil && *groupID != "" {
		if err := db.DB.
			Preload("Unit").
			Preload("Unit.Group").
			Where("orders.unit_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL) AND assigned_to_id IS NULL AND status = ? AND deleted_at IS NULL", *groupID, models.StatusReceived).
			Order("created_at DESC").
			Find(&unassigned).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรายการรอมอบหมายไม่สำเร็จ"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": orders, "unassigned": unassigned})
}

// GET /api/tasks/unassigned — orders not yet assigned, scoped by group
func GetUnassignedOrders(c *gin.Context) {
	_, role, groupID := middleware.GetClaims(c)

	if role != models.RoleHead && role != models.RoleAdmin && role != models.RoleDirector {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์"})
		return
	}

	query := db.DB.Model(&models.Order{}).
		Preload("Unit").Preload("Unit.Group").
		Where("assigned_to_id IS NULL AND status = ?", models.StatusReceived)

	// HEAD: scoped to their group
	if role == models.RoleHead && groupID != nil {
		query = query.Where("orders.unit_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL)", *groupID)
	} else if qGroupID := c.Query("groupId"); qGroupID != "" {
		query = query.Where("orders.group_id = ?", qGroupID)
	}

	var orders []models.Order
	if err := query.Order("orders.created_at DESC").Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": orders})
}

// POST /api/tasks/assign
func AssignTask(c *gin.Context) {
	headID, role, groupID := middleware.GetClaims(c)

	if role != models.RoleHead && role != models.RoleAdmin && role != models.RoleDirector {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์มอบหมายงาน"})
		return
	}

	var input assignInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ?", input.OrderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	if role == models.RoleHead && orderAccessDenial(c, &order, "", role, groupID) != "" {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์มอบหมายงานข้ามกลุ่ม"})
		return
	}

	var staff models.User
	if err := db.DB.First(&staff, "id = ? AND is_active = true", input.StaffID).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่พบเจ้าหน้าที่"})
		return
	}

	if role == models.RoleHead && (staff.GroupID == nil || groupID == nil || *staff.GroupID != *groupID) {
		c.AbortWithStatus(403)
		return
	}
	oldStatus := order.Status
	newStatus := models.StatusAssigned

	// Assigning the same staff member again while the order is still waiting for them
	// changes nothing: no second history row and no second notification.
	if oldStatus == newStatus && order.AssignedToID != nil && *order.AssignedToID == input.StaffID {
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "มอบหมายงานเรียบร้อย"})
		return
	}

	updates := map[string]any{
		"assigned_to_id":      input.StaffID,
		"head_assigned_by_id": headID,
		"status":              newStatus,
	}

	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&order).Where("status = ?", oldStatus).Updates(updates)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return errStateConflict
		}
		return tx.Create(&models.StatusHistory{
			OrderID:    order.ID,
			FromStatus: &oldStatus,
			ToStatus:   newStatus,
			ChangedBy:  headID,
			Note:       strPtr("มอบหมายงานให้ " + staff.Fullname),
		}).Error
	})
	if errors.Is(txErr, errStateConflict) {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "สถานะงานถูกเปลี่ยนแปลงโดยผู้อื่น กรุณาโหลดข้อมูลใหม่"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "มอบหมายงานไม่สำเร็จ"})
		return
	}

	// Notify only after the assignment is committed.
	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}
	createAndPushNotifications(
		[]string{input.StaffID},
		headID,
		&order.ID,
		ws.EventTaskAssigned,
		"ได้รับมอบหมายงานใหม่",
		fmt.Sprintf("คำสั่ง %s: %s", order.OrderCode, order.Subject),
		"info",
		"/orders/"+order.ID,
	)
	ws.EmitToUser(input.StaffID, ws.EventTaskAssigned, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"subject":   order.Subject,
	})
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  newStatus,
	})
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "มอบหมายงานเรียบร้อย"})
}

// POST /api/tasks/accept — STAFF accepts the assigned task
func AcceptTask(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	orderID := c.Param("id")

	var order models.Order
	if err := db.DB.First(&order, "id = ?", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	if role == models.RoleHead && !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}
	if order.AssignedToID == nil || *order.AssignedToID != userID {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "คุณไม่ได้เป็นผู้รับผิดชอบงานนี้"})
		return
	}

	// A retry after the task was already accepted returns success.
	if order.Status == models.StatusAuditing {
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "รับงานสำเร็จ เริ่มขั้นตอนการตรวจสอบ"})
		return
	}

	if order.Status != models.StatusAssigned {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "งานนี้ไม่ได้อยู่ในสถานะรอการตอบรับ"})
		return
	}

	oldStatus := order.Status
	newStatus := models.StatusAuditing

	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&order).Where("status = ? AND assigned_to_id = ?", oldStatus, userID).Update("status", newStatus)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return errStateConflict
		}
		return tx.Create(&models.StatusHistory{
			OrderID:    order.ID,
			FromStatus: &oldStatus,
			ToStatus:   newStatus,
			ChangedBy:  userID,
			Note:       strPtr("เจ้าหน้าที่กดรับงาน"),
		}).Error
	})
	if errors.Is(txErr, errStateConflict) {
		var current models.Order
		if err := db.DB.Select("status", "assigned_to_id").First(&current, "id = ?", order.ID).Error; err == nil &&
			current.Status == newStatus && current.AssignedToID != nil && *current.AssignedToID == userID {
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "รับงานสำเร็จ เริ่มขั้นตอนการตรวจสอบ"})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "สถานะงานถูกเปลี่ยนแปลงโดยผู้อื่น กรุณาโหลดข้อมูลใหม่"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถรับงานได้"})
		return
	}

	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}
	recipients := append(findGroupUsersByRole(order.GroupID, models.RoleHead), findAgencyUsers(order.UnitID)...)
	createAndPushNotifications(
		recipients,
		userID,
		&order.ID,
		ws.EventStatusChanged,
		"เริ่มตรวจสอบคำสั่งแล้ว",
		fmt.Sprintf("คำสั่ง %s อยู่ระหว่างตรวจสอบข้อมูล", order.OrderCode),
		"info",
		"/orders/"+order.ID,
	)
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  newStatus,
	})

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "รับงานสำเร็จ เริ่มขั้นตอนการตรวจสอบ"})
}

// GET /api/tasks/assignable
func GetAssignableStaff(c *gin.Context) {
	_, _, groupID := middleware.GetClaims(c)
	targetGroupID := c.Query("groupId")
	if middleware.HasRole(c, models.RoleHead) && !middleware.HasAnyRole(c, models.RoleDirector, models.RoleAdmin) {
		targetGroupID = ""
	}
	if targetGroupID == "" && groupID != nil {
		targetGroupID = *groupID
	}

	var users []models.User
	db.DB.Where("is_active = true AND (role IN ? OR extra_roles @> ?::jsonb OR extra_roles @> ?::jsonb)",
		[]models.Role{models.RoleStaff, models.RoleClerk}, `["STAFF"]`, `["CLERK"]`).
		Where("group_id = ?", targetGroupID).Find(&users)

	type StaffLoad struct {
		UserID string `json:"userId"`
		Count  int64  `json:"count"`
	}
	var loads []StaffLoad
	db.DB.Model(&models.Order{}).Select("assigned_to_id as user_id, count(*) as count").
		Where("status NOT IN ?", []models.OrderStatus{models.StatusProposed}).
		Group("assigned_to_id").Scan(&loads)

	loadMap := map[string]int64{}
	for _, l := range loads {
		loadMap[l.UserID] = l.Count
	}

	result := []any{}
	for _, u := range users {
		result = append(result, gin.H{
			"id":          u.ID,
			"fullname":    u.Fullname,
			"role":        u.Role,
			"activeCount": loadMap[u.ID],
		})
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": result})
}
