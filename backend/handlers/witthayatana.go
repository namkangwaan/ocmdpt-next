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

// GET /api/config/witthayatana — active positions, standings, and links for order forms
func GetWitthayatanaConfig(c *gin.Context) {
	var positions []models.PersonnelPosition
	if err := db.DB.Where("is_active = ? AND deleted_at IS NULL", true).
		Order("sort_order ASC, created_at ASC").Find(&positions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลตำแหน่งไม่สำเร็จ"})
		return
	}

	var standings []models.AcademicStanding
	if err := db.DB.Where("is_active = ? AND deleted_at IS NULL", true).
		Order("sort_order ASC, created_at ASC").Find(&standings).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลวิทยฐานะไม่สำเร็จ"})
		return
	}

	var links []models.PositionStanding
	if err := db.DB.Where("deleted_at IS NULL").Find(&links).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลความเชื่อมโยงไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"positions": positions,
			"standings": standings,
			"links":     links,
		},
	})
}

// GET /api/admin/witthayatana — all non-deleted positions, standings, and links for Admin
func AdminListWitthayatana(c *gin.Context) {
	var positions []models.PersonnelPosition
	if err := db.DB.Where("deleted_at IS NULL").Order("sort_order ASC, created_at ASC").Find(&positions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลตำแหน่งไม่สำเร็จ"})
		return
	}

	var standings []models.AcademicStanding
	if err := db.DB.Where("deleted_at IS NULL").Order("sort_order ASC, created_at ASC").Find(&standings).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลวิทยฐานะไม่สำเร็จ"})
		return
	}

	var links []models.PositionStanding
	if err := db.DB.Where("deleted_at IS NULL").Find(&links).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลความเชื่อมโยงไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"positions": positions,
			"standings": standings,
			"links":     links,
		},
	})
}

type masterItemInput struct {
	Name      string `json:"name" binding:"required"`
	SortOrder *int   `json:"sortOrder"`
	IsActive  *bool  `json:"isActive"`
}

func CreatePosition(c *gin.Context) {
	var input masterItemInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อตำแหน่ง"})
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ชื่อตำแหน่งต้องไม่ว่าง"})
		return
	}

	var maxSort int
	_ = db.DB.Model(&models.PersonnelPosition{}).Where("deleted_at IS NULL").Select("COALESCE(MAX(sort_order), 0)").Scan(&maxSort).Error
	sortOrder := maxSort + 1
	if input.SortOrder != nil && *input.SortOrder > 0 {
		sortOrder = *input.SortOrder
	}
	isActive := true
	if input.IsActive != nil {
		isActive = *input.IsActive
	}

	var existing models.PersonnelPosition
	if err := db.DB.Unscoped().Where("name = ?", name).First(&existing).Error; err == nil {
		if existing.DeletedAt.Valid {
			if err := db.DB.Unscoped().Model(&existing).Updates(map[string]any{
				"deleted_at":    nil,
				"deleted_by_id": nil,
				"sort_order":    sortOrder,
				"is_active":     isActive,
			}).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกตำแหน่งไม่สำเร็จ"})
				return
			}
			_ = db.DB.First(&existing, "id = ?", existing.ID)
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": existing})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "มีชื่อตำแหน่งนี้อยู่แล้ว"})
		return
	}

	item := models.PersonnelPosition{
		Name:      name,
		SortOrder: sortOrder,
		IsActive:  isActive,
	}
	if err := db.DB.Create(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกตำแหน่งไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": item})
}

func UpdatePosition(c *gin.Context) {
	id := c.Param("id")
	var input masterItemInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ชื่อตำแหน่งต้องไม่ว่าง"})
		return
	}

	updates := map[string]any{"name": name}
	if input.SortOrder != nil {
		updates["sort_order"] = *input.SortOrder
	}
	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
	}
	if err := db.DB.Model(&models.PersonnelPosition{}).Where("id = ? AND deleted_at IS NULL", id).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตตำแหน่งไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func DeletePosition(c *gin.Context) {
	id := c.Param("id")
	callerID, _, _ := middleware.GetClaims(c)
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.PositionStanding{}).Where("position_id = ? AND deleted_at IS NULL", id).
			Update("deleted_by_id", callerID).Error; err != nil {
			return err
		}
		if err := tx.Where("position_id = ?", id).Delete(&models.PositionStanding{}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.PersonnelPosition{}).Where("id = ? AND deleted_at IS NULL", id).
			Update("deleted_by_id", callerID).Error; err != nil {
			return err
		}
		return tx.Delete(&models.PersonnelPosition{}, "id = ?", id).Error
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบตำแหน่งไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func CreateStanding(c *gin.Context) {
	var input masterItemInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุชื่อวิทยฐานะ"})
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ชื่อวิทยฐานะต้องไม่ว่าง"})
		return
	}

	var maxSort int
	_ = db.DB.Model(&models.AcademicStanding{}).Where("deleted_at IS NULL").Select("COALESCE(MAX(sort_order), 0)").Scan(&maxSort).Error
	sortOrder := maxSort + 1
	if input.SortOrder != nil && *input.SortOrder > 0 {
		sortOrder = *input.SortOrder
	}
	isActive := true
	if input.IsActive != nil {
		isActive = *input.IsActive
	}

	var existing models.AcademicStanding
	if err := db.DB.Unscoped().Where("name = ?", name).First(&existing).Error; err == nil {
		if existing.DeletedAt.Valid {
			if err := db.DB.Unscoped().Model(&existing).Updates(map[string]any{
				"deleted_at":    nil,
				"deleted_by_id": nil,
				"sort_order":    sortOrder,
				"is_active":     isActive,
			}).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกวิทยฐานะไม่สำเร็จ"})
				return
			}
			_ = db.DB.First(&existing, "id = ?", existing.ID)
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": existing})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "มีชื่อวิทยฐานะนี้อยู่แล้ว"})
		return
	}

	item := models.AcademicStanding{
		Name:      name,
		SortOrder: sortOrder,
		IsActive:  isActive,
	}
	if err := db.DB.Create(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกวิทยฐานะไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": item})
}

func UpdateStanding(c *gin.Context) {
	id := c.Param("id")
	var input masterItemInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ชื่อวิทยฐานะต้องไม่ว่าง"})
		return
	}

	updates := map[string]any{"name": name}
	if input.SortOrder != nil {
		updates["sort_order"] = *input.SortOrder
	}
	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
	}
	if err := db.DB.Model(&models.AcademicStanding{}).Where("id = ? AND deleted_at IS NULL", id).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตวิทยฐานะไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func DeleteStanding(c *gin.Context) {
	id := c.Param("id")
	callerID, _, _ := middleware.GetClaims(c)
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.PositionStanding{}).Where("standing_id = ? AND deleted_at IS NULL", id).
			Update("deleted_by_id", callerID).Error; err != nil {
			return err
		}
		if err := tx.Where("standing_id = ?", id).Delete(&models.PositionStanding{}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.AcademicStanding{}).Where("id = ? AND deleted_at IS NULL", id).
			Update("deleted_by_id", callerID).Error; err != nil {
			return err
		}
		return tx.Delete(&models.AcademicStanding{}, "id = ?", id).Error
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบวิทยฐานะไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// PUT /api/admin/witthayatana/links
func UpdatePositionStandings(c *gin.Context) {
	callerID, _, _ := middleware.GetClaims(c)
	var input struct {
		PositionID  string   `json:"positionId" binding:"required"`
		StandingIDs []string `json:"standingIds"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	var pos models.PersonnelPosition
	if err := db.DB.Where("id = ? AND deleted_at IS NULL", input.PositionID).First(&pos).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบตำแหน่งที่เลือก"})
		return
	}

	desired := make(map[string]bool, len(input.StandingIDs))
	for _, sid := range input.StandingIDs {
		if s := strings.TrimSpace(sid); s != "" {
			desired[s] = true
		}
	}

	err := db.DB.Transaction(func(tx *gorm.DB) error {
		var current []models.PositionStanding
		if err := tx.Where("position_id = ? AND deleted_at IS NULL", pos.ID).Find(&current).Error; err != nil {
			return err
		}

		currentSet := make(map[string]bool, len(current))
		for _, link := range current {
			currentSet[link.StandingID] = true
			if !desired[link.StandingID] {
				if err := tx.Model(&models.PositionStanding{}).Where("id = ?", link.ID).
					Update("deleted_by_id", callerID).Error; err != nil {
					return err
				}
				if err := tx.Delete(&models.PositionStanding{}, "id = ?", link.ID).Error; err != nil {
					return err
				}
			}
		}

		for sid := range desired {
			if currentSet[sid] {
				continue
			}
			var st models.AcademicStanding
			if err := tx.Where("id = ? AND deleted_at IS NULL", sid).First(&st).Error; err != nil {
				continue
			}
			link := models.PositionStanding{
				PositionID: pos.ID,
				StandingID: st.ID,
			}
			if err := tx.Create(&link).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกความเชื่อมโยงไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "บันทึกความเชื่อมโยงเรียบร้อยแล้ว"})
}
