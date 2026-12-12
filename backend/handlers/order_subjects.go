package handlers

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

// GET /api/config/order-subjects — active subject items for order entry
func GetOrderSubjects(c *gin.Context) {
	var items []models.OrderSubjectItem
	if err := db.DB.Where("is_active = ? AND deleted_at IS NULL", true).
		Order("sort_order ASC, created_at ASC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรายการเรื่องไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// GET /api/admin/order-subjects — all non-deleted subject items for Admin
func AdminListOrderSubjects(c *gin.Context) {
	var items []models.OrderSubjectItem
	if err := db.DB.Where("deleted_at IS NULL").
		Order("sort_order ASC, created_at ASC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรายการเรื่องไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// POST /api/admin/order-subjects — create a new subject item (or restore soft-deleted match)
func CreateOrderSubject(c *gin.Context) {
	var input struct {
		Name            string `json:"name" binding:"required"`
		OrderTypeName   string `json:"orderTypeName"`
		DefaultPosition string `json:"defaultPosition"`
		DefaultStanding string `json:"defaultStanding"`
		SortOrder       *int   `json:"sortOrder"`
		IsActive        *bool  `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อรายการเรื่อง"})
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ชื่อรายการเรื่องต้องไม่ว่าง"})
		return
	}
	orderTypeName := strings.TrimSpace(input.OrderTypeName)
	defaultPosition := strings.TrimSpace(input.DefaultPosition)
	defaultStanding := strings.TrimSpace(input.DefaultStanding)

	var maxSort int
	_ = db.DB.Model(&models.OrderSubjectItem{}).Where("deleted_at IS NULL").Select("COALESCE(MAX(sort_order), 0)").Scan(&maxSort).Error
	sortOrder := maxSort + 1
	if input.SortOrder != nil && *input.SortOrder > 0 {
		sortOrder = *input.SortOrder
	}
	isActive := true
	if input.IsActive != nil {
		isActive = *input.IsActive
	}

	var existing models.OrderSubjectItem
	if err := db.DB.Unscoped().Where("name = ?", name).First(&existing).Error; err == nil {
		if existing.DeletedAt.Valid {
			if err := db.DB.Unscoped().Model(&existing).Updates(map[string]any{
				"deleted_at":       nil,
				"deleted_by_id":    nil,
				"order_type_name":  orderTypeName,
				"default_position": defaultPosition,
				"default_standing": defaultStanding,
				"sort_order":       sortOrder,
				"is_active":        isActive,
			}).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกรายการเรื่องไม่สำเร็จ"})
				return
			}
			_ = db.DB.First(&existing, "id = ?", existing.ID)
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": existing})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "มีรายการเรื่องนี้อยู่ในระบบแล้ว"})
		return
	}

	item := models.OrderSubjectItem{
		Name:            name,
		OrderTypeName:   orderTypeName,
		DefaultPosition: defaultPosition,
		DefaultStanding: defaultStanding,
		SortOrder:       sortOrder,
		IsActive:        isActive,
	}
	if err := db.DB.Create(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "สร้างรายการเรื่องไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": item})
}

// PUT /api/admin/order-subjects/:id — update a subject item
func UpdateOrderSubject(c *gin.Context) {
	id := c.Param("id")
	var input struct {
		Name            *string `json:"name"`
		OrderTypeName   *string `json:"orderTypeName"`
		DefaultPosition *string `json:"defaultPosition"`
		DefaultStanding *string `json:"defaultStanding"`
		SortOrder       *int    `json:"sortOrder"`
		IsActive        *bool   `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	updates := map[string]any{}
	if input.Name != nil {
		trimmed := strings.TrimSpace(*input.Name)
		if trimmed == "" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ชื่อรายการเรื่องต้องไม่ว่าง"})
			return
		}
		updates["name"] = trimmed
	}
	if input.OrderTypeName != nil {
		updates["order_type_name"] = strings.TrimSpace(*input.OrderTypeName)
	}
	if input.DefaultPosition != nil {
		updates["default_position"] = strings.TrimSpace(*input.DefaultPosition)
	}
	if input.DefaultStanding != nil {
		updates["default_standing"] = strings.TrimSpace(*input.DefaultStanding)
	}
	if input.SortOrder != nil {
		updates["sort_order"] = *input.SortOrder
	}
	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
	}
	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่มีข้อมูลที่ต้องการแก้ไข"})
		return
	}
	res := db.DB.Model(&models.OrderSubjectItem{}).Where("id = ? AND deleted_at IS NULL", id).Updates(updates)
	if res.Error != nil {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "ไม่สามารถแก้ไขรายการเรื่องได้ (ชื่ออาจซ้ำ)"})
		return
	}
	if res.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการเรื่อง"})
		return
	}
	var updated models.OrderSubjectItem
	if err := db.DB.First(&updated, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรายการเรื่องที่แก้ไขไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// DELETE /api/admin/order-subjects/:id — soft-delete a subject item
func DeleteOrderSubject(c *gin.Context) {
	id := c.Param("id")
	callerID, _, _ := middleware.GetClaims(c)
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.OrderSubjectItem{}).Where("id = ? AND deleted_at IS NULL", id).
			Update("deleted_by_id", callerID).Error; err != nil {
			return err
		}
		return tx.Delete(&models.OrderSubjectItem{}, "id = ?", id).Error
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบรายการเรื่องไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบรายการเรื่องเรียบร้อยแล้ว"})
}
