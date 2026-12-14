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
	"gorm.io/gorm"
)

type orderDraftInput struct {
	UnitID           string `json:"unitId"`
	DocumentCategory string `json:"documentCategory"`
	OrderType        string `json:"orderType"`
	BookNoMoe        string `json:"bookNoMoe"`
	DateMoe          string `json:"dateMoe"`
	BookNoMission    string `json:"bookNoMission"`
	DateMission      string `json:"dateMission"`
	SummarySubject   string `json:"summarySubject"`
	SetCount         int    `json:"setCount"`
	TotalPersons     int    `json:"totalPersons"`
	Payload          string `json:"payload" binding:"required"`
}

type completeOrderDraftInput struct {
	BatchID string `json:"batchId"`
}

type draftCaller struct {
	userID     string
	role       models.Role
	groupID    *string
	agencyID   *string
	ownerScope string
}

func requireDraftAccess(c *gin.Context) (draftCaller, bool) {
	userID, role, groupID := middleware.GetClaims(c)
	switch role {
	case models.RoleAgency:
		agencyID := middleware.GetAgencyID(c)
		if agencyID == nil || *agencyID == "" {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่พบข้อมูลหน่วยงานของผู้ใช้งาน"})
			return draftCaller{}, false
		}
		return draftCaller{
			userID:     userID,
			role:       role,
			groupID:    groupID,
			agencyID:   agencyID,
			ownerScope: "AGENCY",
		}, true
	case models.RoleAdmin, models.RoleHead, models.RoleClerk:
		return draftCaller{
			userID:     userID,
			role:       role,
			groupID:    groupID,
			ownerScope: "OTEPC",
		}, true
	case models.RoleStaff:
		if !hasClerkPrivilege(role, groupID) {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการรายการบันทึกร่าง"})
			return draftCaller{}, false
		}
		return draftCaller{
			userID:     userID,
			role:       role,
			groupID:    groupID,
			ownerScope: "OTEPC",
		}, true
	default:
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการรายการบันทึกร่าง"})
		return draftCaller{}, false
	}
}

func scopeDraftQuery(q *gorm.DB, caller draftCaller) *gorm.DB {
	if caller.ownerScope == "AGENCY" && caller.agencyID != nil {
		return q.Where("owner_scope = ? AND unit_id = ?", "AGENCY", *caller.agencyID)
	}
	q = q.Where("owner_scope = ?", "OTEPC")
	if caller.role == models.RoleAdmin {
		return q
	}
	if caller.role == models.RoleHead {
		return q.Where("group_id = ? AND (unit_id IS NULL OR unit_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL))", caller.groupID, caller.groupID)
	}
	if caller.groupID != nil && *caller.groupID != "" {
		return q.Where("(created_by_id = ? OR group_id = ?)", caller.userID, *caller.groupID)
	}
	return q.Where("created_by_id = ?", caller.userID)
}

func resolveDraftUnitID(caller draftCaller, rawUnitID string) *string {
	if caller.ownerScope == "AGENCY" {
		return caller.agencyID
	}
	unitPtr := normalizeOptionalStrPtr(&rawUnitID)
	if unitPtr == nil {
		return nil
	}
	var agency models.Agency
	if err := db.DB.First(&agency, "id = ?", *unitPtr).Error; err != nil {
		return nil
	}
	if caller.role != models.RoleAdmin && caller.groupID != nil && *caller.groupID != "" {
		if agency.GroupID == nil || *agency.GroupID != *caller.groupID {
			return nil
		}
	}
	return unitPtr
}

// GET /api/order-drafts
func ListOrderDrafts(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}

	query := scopeDraftQuery(db.DB.Model(&models.OrderDraft{}), caller).
		Preload("Unit").
		Preload("CreatedBy").
		Preload("UpdatedBy").
		Where("submitted_at IS NULL AND deleted_at IS NULL")

	if search := strings.TrimSpace(c.Query("search")); search != "" {
		like := "%" + search + "%"
		query = query.Where(
			"book_no_moe ILIKE ? OR book_no_mission ILIKE ? OR summary_subject ILIKE ? OR order_type ILIKE ?",
			like, like, like, like,
		)
	}
	if cats := parseMultiQuery(c, "documentCategory"); len(cats) > 0 {
		upper := make([]string, 0, len(cats))
		for _, cat := range cats {
			upper = append(upper, strings.ToUpper(cat))
		}
		query = query.Where("document_category IN ?", upper)
	}
	if ots := parseMultiQuery(c, "orderType"); len(ots) > 0 {
		query = query.Where("order_type IN ?", ots)
	}
	if unitIDs := parseMultiQuery(c, "unitId"); len(unitIDs) > 0 {
		query = query.Where("unit_id IN ?", unitIDs)
	}

	var drafts []models.OrderDraft
	if err := query.Order("updated_at DESC").Find(&drafts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงรายการบันทึกร่างได้"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": drafts})
}

// GET /api/order-drafts/:id
func GetOrderDraft(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}
	id := c.Param("id")

	var draft models.OrderDraft
	if err := scopeDraftQuery(db.DB.Unscoped(), caller).
		Preload("Unit").
		Preload("CreatedBy").
		Preload("UpdatedBy").
		First(&draft, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการบันทึกร่าง"})
		return
	}

	if draft.SubmittedAt != nil {
		c.JSON(http.StatusGone, gin.H{
			"success": false,
			"message": "รายการร่างนี้ถูกส่งคำสั่งเข้าระบบเรียบร้อยแล้ว ไม่สามารถนำกลับมาแก้ไขได้",
		})
		return
	}
	if draft.DeletedAt.Valid {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการบันทึกร่าง"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": draft})
}

// POST /api/order-drafts
func CreateOrderDraft(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}

	var input orderDraftInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	if !json.Valid([]byte(input.Payload)) {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รูปแบบ payload ไม่ถูกต้อง"})
		return
	}

	docCat := strings.TrimSpace(input.DocumentCategory)
	if docCat != "" {
		normalizedCat, validCat := normalizeDocumentCategory(docCat)
		if !validCat {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รูปแบบเอกสารไม่ถูกต้อง"})
			return
		}
		docCat = string(normalizedCat)
	}

	setCount := input.SetCount
	if setCount < 1 {
		setCount = 1
	}
	totalPersons := input.TotalPersons
	if totalPersons < 0 {
		totalPersons = 0
	}

	draft := models.OrderDraft{
		OwnerScope:       caller.ownerScope,
		GroupID:          caller.groupID,
		UnitID:           resolveDraftUnitID(caller, input.UnitID),
		CreatedByID:      caller.userID,
		UpdatedByID:      caller.userID,
		DocumentCategory: docCat,
		OrderType:        strings.TrimSpace(input.OrderType),
		BookNoMoe:        strings.TrimSpace(input.BookNoMoe),
		DateMoe:          strings.TrimSpace(input.DateMoe),
		BookNoMission:    strings.TrimSpace(input.BookNoMission),
		DateMission:      strings.TrimSpace(input.DateMission),
		SummarySubject:   strings.TrimSpace(input.SummarySubject),
		SetCount:         setCount,
		TotalPersons:     totalPersons,
		Payload:          input.Payload,
	}

	if err := withDraftFiles(input.Payload, func(tx *gorm.DB) error { return tx.Create(&draft).Error }); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกร่างไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"success": true, "data": draft})
}

// PUT /api/order-drafts/:id
func UpdateOrderDraft(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}
	id := c.Param("id")

	var input orderDraftInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	if !json.Valid([]byte(input.Payload)) {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รูปแบบ payload ไม่ถูกต้อง"})
		return
	}

	var existing models.OrderDraft
	if err := scopeDraftQuery(db.DB.Unscoped(), caller).First(&existing, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการบันทึกร่าง"})
		return
	}
	if existing.SubmittedAt != nil {
		c.JSON(http.StatusConflict, gin.H{
			"success": false,
			"message": "รายการร่างนี้ถูกส่งคำสั่งเข้าระบบเรียบร้อยแล้ว ไม่สามารถแก้ไขได้",
		})
		return
	}
	if existing.DeletedAt.Valid {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการบันทึกร่าง"})
		return
	}

	docCat := strings.TrimSpace(input.DocumentCategory)
	if docCat != "" {
		normalizedCat, validCat := normalizeDocumentCategory(docCat)
		if !validCat {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รูปแบบเอกสารไม่ถูกต้อง"})
			return
		}
		docCat = string(normalizedCat)
	}

	setCount := input.SetCount
	if setCount < 1 {
		setCount = 1
	}
	totalPersons := input.TotalPersons
	if totalPersons < 0 {
		totalPersons = 0
	}

	updates := map[string]any{
		"unit_id":           resolveDraftUnitID(caller, input.UnitID),
		"updated_by_id":     caller.userID,
		"document_category": docCat,
		"order_type":        strings.TrimSpace(input.OrderType),
		"book_no_moe":       strings.TrimSpace(input.BookNoMoe),
		"date_moe":          strings.TrimSpace(input.DateMoe),
		"book_no_mission":   strings.TrimSpace(input.BookNoMission),
		"date_mission":      strings.TrimSpace(input.DateMission),
		"summary_subject":   strings.TrimSpace(input.SummarySubject),
		"set_count":         setCount,
		"total_persons":     totalPersons,
		"payload":           input.Payload,
	}

	if err := withDraftFiles(input.Payload, func(tx *gorm.DB) error {
		res := scopeDraftQuery(tx.Model(&models.OrderDraft{}), caller).
			Where("id = ? AND submitted_at IS NULL AND deleted_at IS NULL", id).
			Updates(updates)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return gorm.ErrRecordNotFound
		}
		return nil
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตร่างไม่สำเร็จ"})
		return
	}

	var updated models.OrderDraft
	if err := db.DB.Preload("Unit").First(&updated, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "โหลดข้อมูลร่างไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": updated})
}

// DELETE /api/order-drafts/:id
func DeleteOrderDraft(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}
	id := c.Param("id")

	var draft models.OrderDraft
	if err := scopeDraftQuery(db.DB, caller).First(&draft, "id = ? AND submitted_at IS NULL", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการบันทึกร่าง"})
		return
	}

	if err := db.DB.Model(&draft).Update("deleted_by_id", caller.userID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบร่างไม่สำเร็จ"})
		return
	}
	if err := db.DB.Delete(&draft).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบร่างไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบรายการร่างเรียบร้อยแล้ว"})
}

// POST /api/order-drafts/:id/complete
func CompleteOrderDraft(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}
	id := c.Param("id")

	var input completeOrderDraftInput
	_ = c.ShouldBindJSON(&input)

	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		var draft models.OrderDraft
		if err := scopeDraftQuery(tx, caller).First(&draft, "id = ? AND submitted_at IS NULL", id).Error; err != nil {
			return err
		}

		now := time.Now()
		batchPtr := normalizeOptionalStrPtr(&input.BatchID)
		if err := tx.Model(&draft).Updates(map[string]any{
			"submitted_at":       now,
			"submitted_batch_id": batchPtr,
			"updated_by_id":      caller.userID,
			"deleted_by_id":      caller.userID,
		}).Error; err != nil {
			return err
		}
		return tx.Delete(&draft).Error
	})
	if txErr != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบรายการร่างที่พร้อมปิดสถานะ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ปิดรายการร่างเรียบร้อยแล้ว"})
}
