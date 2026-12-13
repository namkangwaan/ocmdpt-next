package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
)

var builtinDocumentCategoryCodes = map[string]bool{
	string(models.DocCategoryOrder):          true,
	string(models.DocCategoryRequest):        true,
	string(models.DocCategoryMeetingMinutes): true,
	string(models.DocCategoryOther):          true,
}

func documentCategoryUsageCount(code string) (int64, error) {
	var orderCount int64
	if err := db.DB.Model(&models.Order{}).Where("document_category = ? AND deleted_at IS NULL", code).Count(&orderCount).Error; err != nil {
		return 0, err
	}
	var draftCount int64
	if err := db.DB.Model(&models.OrderDraft{}).Where("document_category = ? AND deleted_at IS NULL", code).Count(&draftCount).Error; err != nil {
		return 0, err
	}
	return orderCount + draftCount, nil
}

func generateDocumentCategoryCode() (string, error) {
	b := make([]byte, 4)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "CAT_" + strings.ToUpper(hex.EncodeToString(b)), nil
}

// GetDocumentCategories returns active document categories for forms and filters.
func GetDocumentCategories(c *gin.Context) {
	var items []models.DocumentCategoryItem
	if err := db.DB.Where("is_active = ?", true).Order("sort_order ASC, created_at ASC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// AdminListDocumentCategories returns all document categories for admin management.
func AdminListDocumentCategories(c *gin.Context) {
	var items []models.DocumentCategoryItem
	if err := db.DB.Order("sort_order ASC, created_at ASC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

type documentCategoryRequest struct {
	Code        string `json:"code"`
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
	SortOrder   *int   `json:"sortOrder"`
	IsActive    *bool  `json:"isActive"`
}

func CreateDocumentCategory(c *gin.Context) {
	var req documentCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อรูปแบบเอกสาร / หนังสือราชการ"})
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อรูปแบบเอกสาร / หนังสือราชการ"})
		return
	}

	code := strings.ToUpper(strings.TrimSpace(req.Code))
	if code == "" {
		generated, err := generateDocumentCategoryCode()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถสร้างรหัสรูปแบบเอกสารได้"})
			return
		}
		code = generated
	}

	var sortOrder int
	if req.SortOrder != nil && *req.SortOrder > 0 {
		sortOrder = *req.SortOrder
	} else {
		var maxSort int
		_ = db.DB.Model(&models.DocumentCategoryItem{}).Where("deleted_at IS NULL").Select("COALESCE(MAX(sort_order), 0)").Scan(&maxSort).Error
		sortOrder = maxSort + 1
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	var existing models.DocumentCategoryItem
	if err := db.DB.Unscoped().Where("code = ?", code).First(&existing).Error; err == nil {
		if existing.DeletedAt.Valid {
			updates := map[string]interface{}{
				"deleted_at":    nil,
				"deleted_by_id": nil,
				"name":          name,
				"description":   strings.TrimSpace(req.Description),
				"sort_order":    sortOrder,
				"is_active":     isActive,
			}
			if err := db.DB.Unscoped().Model(&existing).Updates(updates).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "กู้คืนรูปแบบเอกสารไม่สำเร็จ"})
				return
			}
			if err := db.DB.First(&existing, "id = ?", existing.ID).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "โหลดรูปแบบเอกสารที่กู้คืนไม่สำเร็จ"})
				return
			}
			invalidateDocumentCategoryCache()
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": existing})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "รหัสรูปแบบเอกสารนี้มีอยู่ในระบบแล้ว"})
		return
	}

	item := models.DocumentCategoryItem{
		Code:        code,
		Name:        name,
		Description: strings.TrimSpace(req.Description),
		SortOrder:   sortOrder,
		IsActive:    isActive,
	}
	if err := db.DB.Create(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "สร้างรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	invalidateDocumentCategoryCache()
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": item})
}

func UpdateDocumentCategory(c *gin.Context) {
	id := c.Param("id")
	var item models.DocumentCategoryItem
	if err := db.DB.First(&item, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรูปแบบเอกสาร / หนังสือราชการ"})
		return
	}

	var req documentCategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อรูปแบบเอกสาร / หนังสือราชการ"})
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อรูปแบบเอกสาร / หนังสือราชการ"})
		return
	}

	if req.IsActive != nil && !*req.IsActive && item.Code == string(models.DocCategoryOrder) {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "ไม่สามารถปิดการใช้งานรูปแบบเอกสารหลัก (ORDER) ได้"})
		return
	}

	updates := map[string]interface{}{
		"name":        name,
		"description": strings.TrimSpace(req.Description),
	}
	if req.SortOrder != nil {
		updates["sort_order"] = *req.SortOrder
	}
	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}
	if trimmedCode := strings.ToUpper(strings.TrimSpace(req.Code)); trimmedCode != "" && trimmedCode != item.Code {
		if builtinDocumentCategoryCodes[item.Code] {
			c.JSON(http.StatusConflict, gin.H{"success": false, "message": "ไม่สามารถเปลี่ยนรหัสรูปแบบเอกสารมาตรฐานได้"})
			return
		}
		used, err := documentCategoryUsageCount(item.Code)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ตรวจสอบการใช้งานรูปแบบเอกสารไม่สำเร็จ"})
			return
		}
		if used > 0 {
			c.JSON(http.StatusConflict, gin.H{
				"success": false,
				"message": fmt.Sprintf("ไม่สามารถเปลี่ยนรหัสได้ เนื่องจากมีรายการใช้งานอยู่ %d รายการ", used),
			})
			return
		}
		var dup models.DocumentCategoryItem
		if err := db.DB.Unscoped().Where("code = ? AND id <> ?", trimmedCode, item.ID).First(&dup).Error; err == nil {
			c.JSON(http.StatusConflict, gin.H{"success": false, "message": "รหัสรูปแบบเอกสารนี้มีอยู่ในระบบแล้ว"})
			return
		}
		updates["code"] = trimmedCode
	}

	if err := db.DB.Model(&item).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	if err := db.DB.First(&item, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "โหลดรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	invalidateDocumentCategoryCache()
	c.JSON(http.StatusOK, gin.H{"success": true, "data": item})
}

func DeleteDocumentCategory(c *gin.Context) {
	id := c.Param("id")
	var item models.DocumentCategoryItem
	if err := db.DB.First(&item, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรูปแบบเอกสาร / หนังสือราชการ"})
		return
	}

	if builtinDocumentCategoryCodes[item.Code] {
		c.JSON(http.StatusConflict, gin.H{
			"success": false,
			"message": "ไม่สามารถลบรูปแบบเอกสารมาตรฐานได้ หากไม่ต้องการใช้ให้ปิดการใช้งาน",
		})
		return
	}

	used, err := documentCategoryUsageCount(item.Code)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ตรวจสอบการใช้งานรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	if used > 0 {
		c.JSON(http.StatusConflict, gin.H{
			"success": false,
			"message": fmt.Sprintf("มีรายการที่ใช้รูปแบบเอกสารนี้อยู่ %d รายการ ให้ปิดการใช้งานแทนการลบ", used),
		})
		return
	}

	callerID := c.GetString("userId")
	if callerID == "" {
		callerID = "SYSTEM"
	}
	if err := db.DB.Model(&item).Update("deleted_by_id", callerID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกรหัสผู้ลบไม่สำเร็จ"})
		return
	}
	if err := db.DB.Delete(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	invalidateDocumentCategoryCache()
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบข้อมูลเรียบร้อยแล้ว"})
}
