package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// BulkAssignStaffAgenciesRequest represents the request body for mapping staff to agencies.
type BulkAssignStaffAgenciesRequest struct {
	UserID    string   `json:"userId" binding:"required"`
	AgencyIDs []string `json:"agencyIds" binding:"required"`
	Action    string   `json:"action" binding:"required"` // "assign" or "unassign"
}

// ListStaffAgencies godoc
// @Summary      List staff-to-agency mappings
// @Description  Retrieve active mappings between OTEPC staff and agencies, optionally filtered by groupId, userId, or agencyId
// @Tags         StaffAgencies
// @Produce      json
// @Param        groupId   query     string  false  "Filter by Group ID"
// @Param        userId    query     string  false  "Filter by User (Staff) ID"
// @Param        agencyId  query     string  false  "Filter by Agency ID"
// @Success      200       {object}  map[string]interface{}
// @Failure      403       {object}  map[string]interface{}
// @Failure      500       {object}  map[string]interface{}
// @Security     CookieAuth
// @Router       /staff-agencies [get]
func ListStaffAgencies(c *gin.Context) {
	_, role, groupID := middleware.GetClaims(c)

	query := db.DB.Model(&models.StaffAgency{}).
		Preload("User").
		Preload("Agency").
		Preload("Group")

	// HEAD role is always scoped to their own group
	if role == models.RoleHead {
		if groupID == nil || *groupID == "" {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่พบข้อมูลกลุ่มงานของผู้ใช้"})
			return
		}
		query = query.Where("staff_agencies.group_id = ?", *groupID)
	} else if qGroupID := c.Query("groupId"); qGroupID != "" {
		query = query.Where("staff_agencies.group_id = ?", qGroupID)
	}

	if qUserID := c.Query("userId"); qUserID != "" {
		query = query.Where("staff_agencies.user_id = ?", qUserID)
	}
	if qAgencyID := c.Query("agencyId"); qAgencyID != "" {
		query = query.Where("staff_agencies.agency_id = ?", qAgencyID)
	}

	var mappings []models.StaffAgency
	if err := query.Order("staff_agencies.created_at ASC").Find(&mappings).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงข้อมูลการจับคู่เจ้าหน้าที่กับหน่วยงานได้"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": mappings})
}

// BulkAssignStaffAgencies godoc
// @Summary      Assign or unassign agencies to a staff member
// @Description  Create or soft-delete staff-to-agency mappings for a staff user
// @Tags         StaffAgencies
// @Accept       json
// @Produce      json
// @Param        body  body      BulkAssignStaffAgenciesRequest  true  "Staff-agency assignment payload"
// @Success      200   {object}  map[string]interface{}
// @Failure      400   {object}  map[string]interface{}
// @Failure      403   {object}  map[string]interface{}
// @Failure      404   {object}  map[string]interface{}
// @Failure      500   {object}  map[string]interface{}
// @Security     CookieAuth
// @Router       /staff-agencies/bulk-assign [post]
func BulkAssignStaffAgencies(c *gin.Context) {
	callerID, role, callerGroupID := middleware.GetClaims(c)

	if role != models.RoleAdmin && role != models.RoleHead {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการการจับคู่เจ้าหน้าที่กับหน่วยงาน"})
		return
	}

	var req BulkAssignStaffAgenciesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลคำขอไม่ถูกต้อง"})
		return
	}

	if len(req.AgencyIDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาเลือกหน่วยงานอย่างน้อย 1 หน่วยงาน"})
		return
	}

	if req.Action != "assign" && req.Action != "unassign" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "การดำเนินการไม่ถูกต้อง (assign/unassign)"})
		return
	}

	var staff models.User
	if err := db.DB.Where("id = ? AND is_active = true", req.UserID).First(&staff).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อมูลเจ้าหน้าที่"})
		return
	}

	// HEAD can only manage staff within their own group
	if role == models.RoleHead {
		if callerGroupID == nil || staff.GroupID == nil || *staff.GroupID != *callerGroupID {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการเจ้าหน้าที่นอกกลุ่มงาน"})
			return
		}
	}

	var updatedCount int64
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if req.Action == "assign" {
			var agencies []models.Agency
			if err := tx.Where("id IN ?", req.AgencyIDs).Find(&agencies).Error; err != nil {
				return err
			}
			agencyMap := make(map[string]models.Agency, len(agencies))
			for _, ag := range agencies {
				agencyMap[ag.ID] = ag
			}

			for _, agencyID := range req.AgencyIDs {
				ag, ok := agencyMap[agencyID]
				if !ok {
					continue
				}
				// HEAD can only assign agencies belonging to their own group
				if role == models.RoleHead {
					if ag.GroupID == nil || *ag.GroupID != *callerGroupID {
						return gorm.ErrInvalidData
					}
				}

				groupID := staff.GroupID
				if groupID == nil {
					groupID = ag.GroupID
				}
				rec := models.StaffAgency{
					UserID:   staff.ID,
					AgencyID: agencyID,
					GroupID:  groupID,
				}
				// ON CONFLICT DO NOTHING against idx_staff_agency_active: an existing active
				// mapping, or one created by a concurrent double-submit, is skipped instead
				// of failing the whole batch.
				res := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&rec)
				if res.Error != nil {
					return res.Error
				}
				updatedCount += res.RowsAffected
			}
			return nil
		}

		// unassign: soft-delete with deleted_by_id set first
		var records []models.StaffAgency
		q := tx.Where("user_id = ? AND agency_id IN ?", staff.ID, req.AgencyIDs)
		if role == models.RoleHead && callerGroupID != nil {
			q = q.Where("group_id = ?", *callerGroupID)
		}
		if err := q.Find(&records).Error; err != nil {
			return err
		}

		for i := range records {
			if err := tx.Model(&records[i]).Update("deleted_by_id", callerID).Error; err != nil {
				return err
			}
			if err := tx.Delete(&records[i]).Error; err != nil {
				return err
			}
			updatedCount++
		}
		return nil
	})

	if err != nil {
		if err == gorm.ErrInvalidData {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่สามารถจับคู่หน่วยงานนอกกลุ่มงานได้"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกการจับคู่ไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"count":   updatedCount,
		"message": "บันทึกการจับคู่เจ้าหน้าที่กับหน่วยงานเรียบร้อยแล้ว",
	})
}
