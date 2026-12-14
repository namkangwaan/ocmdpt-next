package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
	"gorm.io/gorm"
)

type createInfoRequestInput struct {
	RequestNote string `json:"requestNote" binding:"required"`
	EvidenceRef string `json:"evidenceRef"`
}

type reviewInfoRequestInput struct {
	Decision   string `json:"decision" binding:"required"` // APPROVE | REJECT
	ReviewNote string `json:"reviewNote"`
}

type respondInfoRequestInput struct {
	ResponseNote     string   `json:"responseNote" binding:"required"`
	AttachmentTokens []string `json:"attachmentTokens"`
}

func marshalTokenListJSON(tokens []string) (string, error) {
	if tokens == nil {
		tokens = []string{}
	}
	b, err := json.Marshal(tokens)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// GET /api/orders/:id/info-requests — lists info requests for an order
func ListOrderInfoRequests(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	orderID := c.Param("id")

	var order models.Order
	if err := db.DB.First(&order, "id = ? AND deleted_at IS NULL", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}
	if !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}

	query := db.DB.Model(&models.OrderInfoRequest{}).
		Preload("RequestedBy").
		Preload("ReviewedBy").
		Preload("RespondedBy").
		Where("order_id = ? AND deleted_at IS NULL", order.ID)

	if role == models.RoleAgency {
		query = query.Where("status IN ?", []models.InfoRequestStatus{
			models.InfoReqApprovedSent,
			models.InfoReqResponded,
		})
	}

	var items []models.OrderInfoRequest
	if err := query.Order("created_at DESC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลคำขอข้อมูลเพิ่มเติมไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// GET /api/info-requests/pending — HEAD queue of PENDING_HEAD info requests
func ListPendingInfoRequests(c *gin.Context) {
	_, role, groupID := middleware.GetClaims(c)
	if role != models.RoleHead && role != models.RoleAdmin && role != models.RoleDirector {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึงรายการรออนุมัติ"})
		return
	}

	query := db.DB.Model(&models.OrderInfoRequest{}).
		Joins("JOIN orders ON orders.id = order_info_requests.order_id").
		Preload("Order").
		Preload("Order.Unit").
		Preload("RequestedBy").
		Where("order_info_requests.status = ? AND order_info_requests.deleted_at IS NULL AND orders.deleted_at IS NULL", models.InfoReqPendingHead)

	if role == models.RoleHead && groupID != nil && *groupID != "" {
		query = query.Where("orders.unit_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL)", *groupID)
	}

	var items []models.OrderInfoRequest
	if err := query.Order("order_info_requests.created_at DESC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงรายการขออนุมัติข้อมูลเพิ่มเติมไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": items})
}

// POST /api/orders/:id/info-requests — STAFF creates an info request requiring HEAD approval
func CreateInfoRequest(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	if !middleware.HasAnyRole(c, models.RoleStaff, models.RoleHead, models.RoleAdmin) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์สร้างคำขอข้อมูลเพิ่มเติม"})
		return
	}

	orderID := c.Param("id")
	var input createInfoRequestInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุข้อความขอข้อมูลเพิ่มเติม"})
		return
	}
	reqNote := strings.TrimSpace(input.RequestNote)
	evidenceRef := strings.TrimSpace(input.EvidenceRef)
	if reqNote == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อความแจ้งความประสงค์และข้อพิจารณาต้องไม่ว่าง"})
		return
	}

	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ? AND deleted_at IS NULL", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	if role == models.RoleHead && orderAccessDenial(c, &order, "", role, groupID) != "" {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึงคำสั่งของกลุ่มอื่น"})
		return
	}
	if !middleware.HasAnyRole(c, models.RoleHead, models.RoleAdmin) {
		if order.AssignedToID == nil || *order.AssignedToID != userID {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ต้องได้รับมอบหมายงานจากหัวหน้ากลุ่มก่อนจึงจะขอข้อมูลเพิ่มเติมได้"})
			return
		}
	}

	if order.Status != models.StatusAuditing && order.Status != models.StatusAuditFinished && order.Status != models.StatusInfoReceived {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ต้องกดรับงานและอยู่ในขั้นตอนการตรวจสอบก่อนจึงจะขอข้อมูลเพิ่มเติมได้"})
		return
	}

	var openCount int64
	if err := db.DB.Model(&models.OrderInfoRequest{}).
		Where("order_id = ? AND status IN ? AND deleted_at IS NULL", order.ID, []models.InfoRequestStatus{
			models.InfoReqPendingHead,
			models.InfoReqApprovedSent,
		}).Count(&openCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ตรวจสอบสถานะคำขอไม่สำเร็จ"})
		return
	}
	if openCount > 0 {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "มีคำขอข้อมูลเพิ่มเติมที่อยู่ระหว่างรออนุมัติหรือรอหน่วยงานตอบกลับอยู่แล้ว"})
		return
	}

	var staff models.User
	_ = db.DB.Select("id, fullname").First(&staff, "id = ?", userID).Error
	staffName := staff.Fullname
	if staffName == "" {
		staffName = "เจ้าหน้าที่ผู้ตรวจสอบ"
	}

	rec := models.OrderInfoRequest{
		OrderID:       order.ID,
		RequestedByID: userID,
		RequestNote:   reqNote,
		EvidenceRef:   evidenceRef,
		Status:        models.InfoReqPendingHead,
	}
	if err := db.DB.Create(&rec).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกคำขอข้อมูลเพิ่มเติมไม่สำเร็จ"})
		return
	}

	unitName := order.Unit.UnitName
	if unitName == "" {
		unitName = "หน่วยงาน"
	}
	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}
	createAndPushNotifications(
		findGroupUsersByRole(order.GroupID, models.RoleHead),
		userID,
		&order.ID,
		ws.EventStatusChanged,
		"ขออนุมัติส่งคำขอข้อมูลเพิ่มเติม",
		fmt.Sprintf("%s ขออนุมัติส่งคำขอข้อมูลเพิ่มเติมสำหรับคำสั่ง %s (%s)", staffName, order.OrderCode, unitName),
		"warning",
		"/orders/"+order.ID+"#info-request",
	)
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  order.Status,
	})

	_ = db.DB.Preload("RequestedBy").First(&rec, "id = ?", rec.ID).Error
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": rec, "message": "ส่งคำขอให้หัวหน้ากลุ่มพิจารณาอนุมัติแล้ว"})
}

// POST /api/orders/:id/info-requests/:reqId/review — HEAD approves or rejects STAFF info request
func ReviewInfoRequest(c *gin.Context) {
	headID, role, groupID := middleware.GetClaims(c)
	if role != models.RoleHead && role != models.RoleAdmin {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "เฉพาะหัวหน้ากลุ่มหรือผู้ดูแลระบบเท่านั้น"})
		return
	}

	orderID := c.Param("id")
	reqID := c.Param("reqId")
	var input reviewInfoRequestInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	decision := strings.ToUpper(strings.TrimSpace(input.Decision))
	reviewNote := strings.TrimSpace(input.ReviewNote)
	if decision != "APPROVE" && decision != "REJECT" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุผลการพิจารณา APPROVE หรือ REJECT"})
		return
	}
	if decision == "REJECT" && reviewNote == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุสาเหตุการไม่อนุมัติ (Reject)"})
		return
	}

	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ? AND deleted_at IS NULL", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}
	if role == models.RoleHead && orderAccessDenial(c, &order, "", role, groupID) != "" {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์พิจารณาคำสั่งของกลุ่มอื่น"})
		return
	}

	var req models.OrderInfoRequest
	if err := db.DB.First(&req, "id = ? AND order_id = ? AND deleted_at IS NULL", reqID, order.ID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำขอข้อมูลเพิ่มเติม"})
		return
	}
	if req.Status != models.InfoReqPendingHead {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "คำขอนี้ถูกพิจารณาไปแล้ว"})
		return
	}

	now := time.Now()
	fromStatus := order.Status
	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		nextReqStatus := models.InfoReqApprovedSent
		if decision == "REJECT" {
			nextReqStatus = models.InfoReqRejected
		}
		res := tx.Model(&req).
			Where("status = ? AND order_id = ?", models.InfoReqPendingHead, order.ID).
			Updates(map[string]any{
				"status":         nextReqStatus,
				"reviewed_by_id": headID,
				"review_note":    reviewNote,
				"reviewed_at":    &now,
			})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return errStateConflict
		}

		if decision == "APPROVE" {
			if err := tx.Model(&order).Where("id = ?", order.ID).Update("status", models.StatusRequestingInfo).Error; err != nil {
				return err
			}
			histNote := req.RequestNote
			if err := tx.Create(&models.StatusHistory{
				OrderID:    order.ID,
				FromStatus: &fromStatus,
				ToStatus:   models.StatusRequestingInfo,
				ChangedBy:  headID,
				Note:       &histNote,
			}).Error; err != nil {
				return err
			}
			noteContent := "[คำขอข้อมูลเพิ่มเติม — อนุมัติโดยหัวหน้ากลุ่ม]\n" + req.RequestNote
			if req.EvidenceRef != "" {
				noteContent += "\nหลักฐานที่อ้างอิง: " + req.EvidenceRef
			}
			return tx.Create(&models.OrderNote{
				OrderID:   order.ID,
				AuthorID:  req.RequestedByID,
				Content:   noteContent,
				IsPrivate: false,
			}).Error
		}
		return nil
	})

	if txErr == errStateConflict {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "คำขอนี้ถูกพิจารณาไปแล้ว"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกผลการพิจารณาไม่สำเร็จ"})
		return
	}

	unitName := order.Unit.UnitName
	if unitName == "" {
		unitName = "หน่วยงาน"
	}
	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}

	if decision == "APPROVE" {
		createAndPushNotifications(
			findAgencyUsers(order.UnitID),
			headID,
			&order.ID,
			ws.EventStatusChanged,
			"สำนักงาน ก.ค.ศ. ขอข้อมูลเพิ่มเติม",
			fmt.Sprintf("คำสั่ง %s (%s): %s", order.OrderCode, unitName, req.RequestNote),
			"warning",
			"/orders/"+order.ID+"#info-request",
		)
		createAndPushNotifications(
			[]string{req.RequestedByID},
			headID,
			&order.ID,
			ws.EventStatusChanged,
			"หัวหน้ากลุ่มอนุมัติคำขอข้อมูลเพิ่มเติมแล้ว",
			fmt.Sprintf("คำสั่ง %s ส่งแจ้งหน่วยงาน %s เรียบร้อยแล้ว", order.OrderCode, unitName),
			"success",
			"/orders/"+order.ID+"#info-request",
		)
		createAndPushNotifications(
			findAgencyStaffByRole(order.UnitID, models.RoleClerk),
			headID,
			&order.ID,
			ws.EventStatusChanged,
			"ขอข้อมูลเพิ่มเติม",
			fmt.Sprintf("คำสั่ง %s (%s) อยู่ระหว่างขอข้อมูลเพิ่มเติมจากหน่วยงาน", order.OrderCode, unitName),
			"warning",
			"/orders/"+order.ID+"#info-request",
		)
		ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
			"orderId":   order.ID,
			"orderCode": order.OrderCode,
			"toStatus":  models.StatusRequestingInfo,
		})
	} else {
		createAndPushNotifications(
			[]string{req.RequestedByID},
			headID,
			&order.ID,
			ws.EventStatusChanged,
			"หัวหน้ากลุ่มไม่อนุมัติคำขอข้อมูลเพิ่มเติม",
			fmt.Sprintf("คำสั่ง %s: %s", order.OrderCode, reviewNote),
			"warning",
			"/orders/"+order.ID+"#info-request",
		)
		ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
			"orderId":   order.ID,
			"orderCode": order.OrderCode,
			"toStatus":  order.Status,
		})
	}

	_ = db.DB.Preload("RequestedBy").Preload("ReviewedBy").First(&req, "id = ?", req.ID).Error
	msg := "อนุมัติและส่งคำขอข้อมูลเพิ่มเติมไปยังหน่วยงานแล้ว"
	if decision == "REJECT" {
		msg = "ไม่อนุมัติคำขอข้อมูลเพิ่มเติมเรียบร้อยแล้ว"
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": req, "message": msg})
}

// POST /api/orders/:id/info-requests/:reqId/respond — AGENCY responds with explanation & attachments
func RespondInfoRequest(c *gin.Context) {
	userID, role, _ := middleware.GetClaims(c)
	if role != models.RoleAgency {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "เฉพาะเจ้าหน้าที่หน่วยงานเจ้าของคำสั่งเท่านั้น"})
		return
	}

	orderID := c.Param("id")
	reqID := c.Param("reqId")
	var input respondInfoRequestInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุเหตุผลหรือคำชี้แจงตอบกลับ"})
		return
	}
	respNote := strings.TrimSpace(input.ResponseNote)
	if respNote == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เหตุผลหรือคำชี้แจงต้องไม่ว่าง"})
		return
	}

	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ? AND deleted_at IS NULL", orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	agencyID := middleware.GetAgencyID(c)
	if agencyID == nil || order.UnitID != *agencyID {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ตอบกลับคำสั่งของหน่วยงานอื่น"})
		return
	}

	var req models.OrderInfoRequest
	if err := db.DB.First(&req, "id = ? AND order_id = ? AND deleted_at IS NULL", reqID, order.ID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำขอข้อมูลเพิ่มเติม"})
		return
	}
	if req.Status != models.InfoReqApprovedSent {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "คำขอนี้ไม่อยู่ในสถานะรอการตอบกลับจากหน่วยงาน"})
		return
	}

	cleanTokens := make([]string, 0, len(input.AttachmentTokens))
	seen := make(map[string]struct{}, len(input.AttachmentTokens))
	for _, t := range input.AttachmentTokens {
		trimmed := strings.TrimSpace(t)
		if trimmed == "" {
			continue
		}
		if _, dup := seen[trimmed]; !dup {
			seen[trimmed] = struct{}{}
			cleanTokens = append(cleanTokens, trimmed)
		}
	}

	mergedAttachments := make([]string, 0, len(order.AttachmentTokens)+len(cleanTokens))
	existingSet := make(map[string]struct{}, len(order.AttachmentTokens))
	for _, t := range order.AttachmentTokens {
		existingSet[t] = struct{}{}
		mergedAttachments = append(mergedAttachments, t)
	}
	for _, t := range cleanTokens {
		if _, exists := existingSet[t]; !exists {
			mergedAttachments = append(mergedAttachments, t)
		}
	}

	respTokensJSON, err := marshalTokenListJSON(cleanTokens)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เตรียมข้อมูลไฟล์แนบไม่สำเร็จ"})
		return
	}
	mergedTokensJSON, err := marshalTokenListJSON(mergedAttachments)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เตรียมข้อมูลไฟล์แนบไม่สำเร็จ"})
		return
	}

	now := time.Now()
	fromStatus := order.Status
	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := lockUploads(tx, cleanTokens); err != nil {
			return err
		}
		res := tx.Model(&req).
			Where("status = ? AND order_id = ?", models.InfoReqApprovedSent, order.ID).
			Updates(map[string]any{
				"status":                     models.InfoReqResponded,
				"responded_by_id":            userID,
				"response_note":              respNote,
				"response_attachment_tokens": respTokensJSON,
				"responded_at":               &now,
			})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return errStateConflict
		}

		if err := tx.Model(&order).Where("id = ?", order.ID).Updates(map[string]any{
			"status":            models.StatusInfoReceived,
			"attachment_tokens": mergedTokensJSON,
		}).Error; err != nil {
			return err
		}

		if err := tx.Create(&models.StatusHistory{
			OrderID:    order.ID,
			FromStatus: &fromStatus,
			ToStatus:   models.StatusInfoReceived,
			ChangedBy:  userID,
			Note:       &respNote,
		}).Error; err != nil {
			return err
		}

		return tx.Create(&models.OrderNote{
			OrderID:   order.ID,
			AuthorID:  userID,
			Content:   "[คำชี้แจง/ข้อมูลเพิ่มเติมจากหน่วยงาน]\n" + respNote,
			IsPrivate: false,
		}).Error
	})

	if txErr == errStateConflict {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "คำขอนี้ถูกตอบกลับไปแล้ว"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกคำชี้แจงไม่สำเร็จ"})
		return
	}

	unitName := order.Unit.UnitName
	if unitName == "" {
		unitName = "หน่วยงาน"
	}
	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}

	var recipients []string
	if order.AssignedToID != nil {
		recipients = append(recipients, *order.AssignedToID)
	}
	recipients = append(recipients, req.RequestedByID)
	recipients = append(recipients, findGroupUsersByRole(order.GroupID, models.RoleHead)...)

	createAndPushNotifications(
		recipients,
		userID,
		&order.ID,
		ws.EventStatusChanged,
		"หน่วยงานตอบกลับข้อมูลเพิ่มเติมแล้ว",
		fmt.Sprintf("%s ส่งคำชี้แจงและเอกสารเพิ่มเติมสำหรับคำสั่ง %s แล้ว", unitName, order.OrderCode),
		"success",
		"/orders/"+order.ID+"#info-request",
	)
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  models.StatusInfoReceived,
	})

	_ = db.DB.Preload("RequestedBy").Preload("ReviewedBy").Preload("RespondedBy").First(&req, "id = ?", req.ID).Error
	c.JSON(http.StatusOK, gin.H{"success": true, "data": req, "message": "ส่งคำชี้แจงและเอกสารเพิ่มเติมเรียบร้อยแล้ว"})
}
