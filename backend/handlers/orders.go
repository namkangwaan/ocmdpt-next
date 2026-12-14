package handlers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
	"github.com/ocmdpt/backend/ws"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// ── Schemas ───────────────────────────────────────────────────────────

type createOrderInput struct {
	BatchID              *string            `json:"batchId"`
	UnitID               string             `json:"unitId"        example:"uuid-agency-id"`
	DocumentCategory     string             `json:"documentCategory" example:"ORDER"`
	OrderNo              string             `json:"orderNo"          example:"99/2569"`
	OrderYear            string             `json:"orderYear"        example:"2569"`
	OrderDate            string             `json:"orderDate"        example:"2026-12-04"`
	BookNoMoe            *string            `json:"bookNoMoe"     example:"ศธ 0206.3/1234"`
	DateMoe              *string            `json:"dateMoe"`
	BookNoOtepc          *string            `json:"bookNoOtepc"   example:"กคศ 0206.3/5678"`
	DateOtepc            *string            `json:"dateOtepc"`
	BookNoMission        string             `json:"bookNoMission" example:"ภารกิจ/999"`
	DateMission          string             `json:"dateMission"`
	Subject              string             `json:"subject"       example:"ขออนุมัติเลื่อนวิทยฐานะ ชำนาญการพิเศษ"`
	OrderType            string             `json:"orderType"     example:"วิทยฐานะ"`
	OrderTypeID          *string            `json:"orderTypeId"`
	PositionTitle        string             `json:"positionTitle,omitempty"`
	AcademicStanding     string             `json:"academicStanding,omitempty"`
	CriteriaCircular     string             `json:"criteriaCircular,omitempty"`
	PersonCount          int                `json:"personCount,omitempty"`
	WitthayatanaItems    []WitthayatanaItem `json:"witthayatanaItems,omitempty"`
	MainFileToken        *string            `json:"mainFileToken"`
	AttachmentTokens     []string           `json:"attachmentTokens"`
	Status               *string            `json:"status"` // "DRAFT" or "RECEIVED"
	AttachedItems        []AttachedPerson   `json:"attachedItems"`
	AgencyNote           *string            `json:"agencyNote"`
	SubmitAdditionalInfo bool               `json:"submitAdditionalInfo"`
}

type updateStatusInput struct {
	Status string  `json:"status"  binding:"required" example:"AUDITING"`
	Note   *string `json:"note"    example:"เอกสารครบถ้วน รอตรวจสอบเชิงลึก"`
}

type receiveOrderInput struct {
	BookNoOtepc   string  `json:"bookNoOtepc"`
	BookNoMission string  `json:"bookNoMission"`
	DateMission   string  `json:"dateMission"`
	DateOtepc     string  `json:"dateOtepc"`
	Note          *string `json:"note"`
	ReceiveBatch  bool    `json:"receiveBatch"`
}

type WitthayatanaItem struct {
	PositionTitle    string `json:"positionTitle"`
	AcademicStanding string `json:"academicStanding"`
	PersonCount      int    `json:"personCount"`
	CriteriaCircular string `json:"criteriaCircular,omitempty"`
}

type AttachedPerson struct {
	IDCard      string `json:"idCard,omitempty"` // Encrypted (for reveal only)
	IDCard_CODE string `json:"idCard_CODE"`      // Pseudonymized unique alias
	Fullname    string `json:"fullname"`
	Position    string `json:"position"`
	Level       string `json:"level"`
}

// generateIDCode creates a unique, non-reversible alias for an ID card number
func generateIDCode(idCard string) string {
	if idCard == "" {
		return ""
	}
	h := sha256.New()
	h.Write([]byte(idCard + config.C.SaltKey))
	return "ID-" + hex.EncodeToString(h.Sum(nil))[:12]
}

type OrderDataSchema struct {
	BatchID               string             `json:"batchId,omitempty"`
	DocumentCategory      string             `json:"documentCategory"`
	DocumentCategoryLabel string             `json:"documentCategoryLabel"`
	OrderNo               string             `json:"orderNo"`
	OrderYear             string             `json:"orderYear,omitempty"`
	OrderDate             string             `json:"orderDate"`
	BookNoMoe             string             `json:"bookNoMoe"`
	DateMoe               string             `json:"dateMoe"`
	BookNoOtepc           string             `json:"bookNoOtepc"`
	DateOtepc             string             `json:"dateOtepc"`
	BookNoMission         string             `json:"bookNoMission"`
	DateMission           string             `json:"dateMission"`
	OrderType             string             `json:"orderType"`
	OrderTypeID           string             `json:"orderTypeId,omitempty"`
	PositionTitle         string             `json:"positionTitle,omitempty"`
	AcademicStanding      string             `json:"academicStanding,omitempty"`
	CriteriaCircular      string             `json:"criteriaCircular,omitempty"`
	PersonCount           int                `json:"personCount,omitempty"`
	WitthayatanaItems     []WitthayatanaItem `json:"witthayatanaItems,omitempty"`
	AuditNotes            string             `json:"auditNotes"`
	AttachedItems         []AttachedPerson   `json:"attachedItems"`
}

func parseFlexibleDate(raw string) (*time.Time, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return nil, nil
	}
	for _, layout := range []string{"2006-01-02", time.RFC3339, "2006-01-02T15:04:05"} {
		if t, err := time.Parse(layout, s); err == nil {
			return &t, nil
		}
	}
	return nil, fmt.Errorf("invalid date format: %s", raw)
}

func parseFlexibleDatePtr(raw *string) (*time.Time, error) {
	if raw == nil {
		return nil, nil
	}
	return parseFlexibleDate(*raw)
}

func normalizeOptionalStrPtr(p *string) *string {
	if p == nil {
		return nil
	}
	s := strings.TrimSpace(*p)
	if s == "" {
		return nil
	}
	return &s
}

func normalizeDocumentCategory(raw string) (models.DocumentCategory, bool) {
	code := strings.ToUpper(strings.TrimSpace(raw))
	if code == "" {
		return "", false
	}
	if builtinDocumentCategoryCodes[code] {
		return models.DocumentCategory(code), true
	}
	if names := documentCategoryNames(); len(names) > 0 {
		if _, ok := names[code]; ok {
			return models.DocumentCategory(code), true
		}
	}
	return "", false
}

// parseMultiQuery reads repeated query keys and comma-separated values.
// Example: ?orderType=a&orderType=b or ?orderType=a,b
func parseMultiQuery(c *gin.Context, key string) []string {
	seen := make(map[string]struct{})
	out := make([]string, 0)
	add := func(raw string) {
		for _, part := range strings.Split(raw, ",") {
			v := strings.TrimSpace(part)
			if v == "" {
				continue
			}
			if _, ok := seen[v]; ok {
				continue
			}
			seen[v] = struct{}{}
			out = append(out, v)
		}
	}
	for _, v := range c.QueryArray(key) {
		add(v)
	}
	if len(out) == 0 {
		add(c.Query(key))
	}
	return out
}

func categoryLabel(cat models.DocumentCategory) string {
	code := strings.ToUpper(strings.TrimSpace(string(cat)))
	if names := documentCategoryNames(); len(names) > 0 {
		if name := strings.TrimSpace(names[code]); name != "" {
			return name
		}
	}
	switch models.DocumentCategory(code) {
	case models.DocCategoryOrder:
		return "คำสั่ง"
	case models.DocCategoryRequest:
		return "คำขอ"
	case models.DocCategoryMeetingMinutes:
		return "รายงานการประชุม"
	case models.DocCategoryOther:
		return "อื่น ๆ"
	default:
		return code
	}
}

func documentTerm(cat models.DocumentCategory) string {
	switch cat {
	case models.DocCategoryOrder:
		return "คำสั่ง"
	case models.DocCategoryRequest:
		return "คำขอ"
	case models.DocCategoryMeetingMinutes:
		return "รายงานการประชุม"
	case models.DocCategoryOther:
		return "เอกสาร"
	default:
		cleaned := strings.TrimSpace(strings.TrimRight(categoryLabel(cat), "ฯ"))
		if cleaned != "" {
			return cleaned
		}
		return "เอกสาร"
	}
}

type resolvedOrderFields struct {
	Category    models.DocumentCategory
	OrderNo     string
	OrderDate   *time.Time
	DateMission *time.Time
	DateMoe     *time.Time
	DateOtepc   *time.Time
	OrderType   string
	OrderTypeID *string
	MainToken   *string
}

func resolveAndValidateOrderInput(input *createOrderInput, isDraft bool, isAgency bool) (*resolvedOrderFields, string) {
	requireCore := !isDraft || isAgency
	requireMission := !isDraft && !isAgency

	docCat, ok := normalizeDocumentCategory(input.DocumentCategory)
	if !ok {
		if requireCore {
			return nil, "กรุณาเลือกรูปแบบเอกสาร / หนังสือราชการ"
		}
		docCat = models.DocCategoryOrder
	}
	term := documentTerm(docCat)

	orderDate, err := parseFlexibleDate(input.OrderDate)
	if err != nil {
		return nil, fmt.Sprintf("รูปแบบวันที่ลง%sไม่ถูกต้อง", term)
	}
	dateMission, err := parseFlexibleDate(input.DateMission)
	if err != nil {
		return nil, "รูปแบบวันที่รับภารกิจไม่ถูกต้อง"
	}
	dateMoe, err := parseFlexibleDatePtr(input.DateMoe)
	if err != nil {
		return nil, "รูปแบบวันที่หนังสือ ศธ. ไม่ถูกต้อง"
	}
	dateOtepc, err := parseFlexibleDatePtr(input.DateOtepc)
	if err != nil {
		return nil, "รูปแบบวันที่หนังสือ ก.ค.ศ. ไม่ถูกต้อง"
	}

	orderNo := strings.TrimSpace(input.OrderNo)
	orderTypeID := normalizeOptionalStrPtr(input.OrderTypeID)
	orderTypeName := strings.TrimSpace(input.OrderType)
	mainToken := normalizeOptionalStrPtr(input.MainFileToken)

	if requireCore {
		if orderDate == nil {
			return nil, fmt.Sprintf("กรุณาระบุวันที่ลง%s", term)
		}
		if isAgency {
			if input.BookNoMoe == nil || strings.TrimSpace(*input.BookNoMoe) == "" {
				return nil, "กรุณากรอกเลขที่ / วันที่ (หนังสือนำส่ง)"
			}
			if dateMoe == nil {
				return nil, "กรุณาเลือกวันที่หนังสือส่ง"
			}
		}
		if strings.TrimSpace(input.Subject) == "" {
			return nil, fmt.Sprintf("กรุณากรอกชื่อเรื่อง%s", term)
		}
		if mainToken == nil {
			return nil, fmt.Sprintf("กรุณาอัปโหลดไฟล์%sหลัก (PDF หรือรูปภาพ)", term)
		}
	}

	if requireMission {
		if dateMission == nil {
			return nil, "กรุณาระบุวันที่รับภารกิจ"
		}
		if strings.TrimSpace(input.BookNoMission) == "" {
			return nil, "กรุณากรอกเลขที่หนังสือภารกิจ"
		}
	}

	switch docCat {
	case models.DocCategoryOrder:
		if requireCore && orderNo == "" {
			return nil, "กรุณากรอกเลขที่คำสั่ง"
		}
		if orderTypeID != nil {
			var ot models.OrderType
			if err := db.DB.Where("id = ? AND is_active = ?", *orderTypeID, true).First(&ot).Error; err != nil {
				return nil, "ไม่พบประเภทคำสั่งที่เลือก"
			}
			orderTypeName = ot.TypeName
		} else if requireCore {
			return nil, "กรุณาเลือกประเภทของคำสั่ง"
		}
	case models.DocCategoryRequest:
		orderTypeID = nil
		if orderTypeName == "" {
			orderTypeName = "คำขอ"
		}
	case models.DocCategoryMeetingMinutes:
		orderTypeID = nil
		if orderTypeName == "" {
			orderTypeName = "รายงานการประชุม"
		}
	case models.DocCategoryOther:
		orderTypeID = nil
		orderTypeName = "อื่นๆ"
	default:
		orderTypeID = nil
		if orderTypeName == "" {
			orderTypeName = categoryLabel(docCat)
		}
	}

	if docCat == models.DocCategoryOrder && orderTypeName == "วิทยฐานะ" {
		items := normalizeWitthayatanaInput(input)
		if requireCore && len(items) == 0 {
			return nil, "กรุณาเพิ่มข้อมูลตำแหน่ง วิทยฐานะ และจำนวนรายอย่างน้อย 1 รายการ"
		}
		for _, item := range items {
			if item.PositionTitle == "" {
				if requireCore {
					return nil, "กรุณาเลือกตำแหน่งให้ครบทุกแถว"
				}
				continue
			}
			var posRec models.PersonnelPosition
			if err := db.DB.Where("name = ? AND is_active = ? AND deleted_at IS NULL", item.PositionTitle, true).First(&posRec).Error; err != nil {
				return nil, "ตำแหน่งไม่ถูกต้องหรือถูกปิดใช้งาน: " + item.PositionTitle
			}
			if item.AcademicStanding == "" {
				if requireCore {
					return nil, "กรุณาเลือกวิทยฐานะให้ครบทุกแถว"
				}
				continue
			}
			var stRec models.AcademicStanding
			if err := db.DB.Where("name = ? AND is_active = ? AND deleted_at IS NULL", item.AcademicStanding, true).First(&stRec).Error; err != nil {
				return nil, "วิทยฐานะไม่ถูกต้องหรือถูกปิดใช้งาน: " + item.AcademicStanding
			}
			var linkCount int64
			_ = db.DB.Model(&models.PositionStanding{}).Where("position_id = ? AND deleted_at IS NULL", posRec.ID).Count(&linkCount).Error
			if linkCount > 0 {
				var matched int64
				_ = db.DB.Model(&models.PositionStanding{}).Where("position_id = ? AND standing_id = ? AND deleted_at IS NULL", posRec.ID, stRec.ID).Count(&matched).Error
				if matched == 0 {
					return nil, fmt.Sprintf("วิทยฐานะ \"%s\" ไม่ได้เชื่อมโยงกับตำแหน่ง \"%s\"", item.AcademicStanding, item.PositionTitle)
				}
			}
			if requireCore && (item.PersonCount < 1 || item.PersonCount > 999) {
				return nil, "กรุณาระบุจำนวนรายเป็นจำนวนเต็ม 1 - 999"
			}
		}
	}

	return &resolvedOrderFields{
		Category:    docCat,
		OrderNo:     orderNo,
		OrderDate:   orderDate,
		DateMission: dateMission,
		DateMoe:     dateMoe,
		DateOtepc:   dateOtepc,
		OrderType:   orderTypeName,
		OrderTypeID: orderTypeID,
		MainToken:   mainToken,
	}, ""
}

func buildOrderData(input createOrderInput, resolved *resolvedOrderFields, existingAuditNotes string) (string, error) {
	encryptedItems := make([]AttachedPerson, len(input.AttachedItems))
	for i, item := range input.AttachedItems {
		code := generateIDCode(item.IDCard)
		encID, err := utils.Encrypt(item.IDCard)
		if err != nil {
			return "", err
		}

		encryptedItems[i] = item
		encryptedItems[i].IDCard = encID
		encryptedItems[i].IDCard_CODE = code
	}

	posTitle := ""
	acadStanding := ""
	criteriaCircular := ""
	var witthayatanaItems []WitthayatanaItem
	if resolved.Category == models.DocCategoryOrder && resolved.OrderType == "วิทยฐานะ" {
		witthayatanaItems = normalizeWitthayatanaInput(&input)
		if len(witthayatanaItems) > 0 {
			posTitle = witthayatanaItems[0].PositionTitle
			acadStanding = witthayatanaItems[0].AcademicStanding
			criteriaCircular = witthayatanaItems[0].CriteriaCircular
		}
		if criteriaCircular == "" {
			criteriaCircular = strings.TrimSpace(input.CriteriaCircular)
		}
	}

	dataMap := OrderDataSchema{
		BatchID:               ptrToString(input.BatchID),
		DocumentCategory:      string(resolved.Category),
		DocumentCategoryLabel: categoryLabel(resolved.Category),
		OrderNo:               resolved.OrderNo,
		OrderYear:             strings.TrimSpace(input.OrderYear),
		OrderDate:             timePtrToString(resolved.OrderDate),
		BookNoMoe:             ptrToString(input.BookNoMoe),
		DateMoe:               timePtrToString(resolved.DateMoe),
		BookNoOtepc:           ptrToString(input.BookNoOtepc),
		DateOtepc:             timePtrToString(resolved.DateOtepc),
		BookNoMission:         strings.TrimSpace(input.BookNoMission),
		DateMission:           timePtrToString(resolved.DateMission),
		OrderType:             resolved.OrderType,
		OrderTypeID:           ptrToString(resolved.OrderTypeID),
		PositionTitle:         posTitle,
		AcademicStanding:      acadStanding,
		CriteriaCircular:      criteriaCircular,
		PersonCount:           resolveOrderPersonCount(input, resolved),
		WitthayatanaItems:     witthayatanaItems,
		AuditNotes:            existingAuditNotes,
		AttachedItems:         encryptedItems,
	}
	jsonData, err := json.Marshal(dataMap)
	if err != nil {
		return "", err
	}
	return string(jsonData), nil
}

// ── Access Control ───────────────────────────────────────────────────

func agencyGroupID(order *models.Order) *string {
	if order.Unit.ID != "" {
		return order.Unit.GroupID
	}
	if order.UnitID == "" {
		return nil
	}
	var agency models.Agency
	if err := db.DB.Select("group_id").Where("id = ? AND deleted_at IS NULL", order.UnitID).First(&agency).Error; err != nil {
		return nil
	}
	return agency.GroupID
}

func effectiveOrderGroupID(order *models.Order) *string {
	if g := agencyGroupID(order); g != nil && *g != "" {
		return g
	}
	return order.GroupID
}

// orderAccessDenial evaluates whether the caller may access the order. It returns "" when
// access is allowed, otherwise the (Thai) denial message. It never writes a response.
func orderAccessDenial(c *gin.Context, order *models.Order, userID string, role models.Role, groupID *string) string {
	switch role {
	case models.RoleAdmin, models.RoleDirector:
		return ""
	case models.RoleHead:
		ag := agencyGroupID(order)
		if groupID == nil || *groupID == "" || ag == nil || *ag != *groupID {
			return "ไม่มีสิทธิ์เข้าถึงคำสั่งของกลุ่มอื่น"
		}
		return ""
	case models.RoleClerk:
		if order.AssignedToID != nil && *order.AssignedToID == userID {
			return ""
		}
		if order.CreatedByID != nil && *order.CreatedByID == userID {
			return ""
		}
		eff := effectiveOrderGroupID(order)
		if groupID != nil && eff != nil && *eff == *groupID {
			return ""
		}
		return "ไม่มีสิทธิ์เข้าถึงคำสั่งนี้"
	case models.RoleAgency:
		agencyID := middleware.GetAgencyID(c)
		if agencyID != nil && order.UnitID == *agencyID {
			return ""
		}
		return "ไม่มีสิทธิ์เข้าถึงคำสั่งของหน่วยงานอื่น"
	default: // STAFF
		if order.AssignedToID != nil && *order.AssignedToID == userID {
			return ""
		}
		eff := effectiveOrderGroupID(order)
		if hasClerkPrivilege(role, groupID) && order.CreatedByID != nil && *order.CreatedByID == userID {
			return ""
		}
		// Group orders (including DRAFT awaiting registration) are view-only for STAFF in the same group.
		if groupID != nil && eff != nil && *eff == *groupID {
			return ""
		}
		return "ไม่มีสิทธิ์เข้าถึงคำสั่งนี้"
	}
}

func notifyAgencySubmittedOrder(userID string, agencyID string, agencyName string, order *models.Order) {
	clerks := findAgencyStaffByRole(agencyID, models.RoleClerk)
	if len(clerks) == 0 {
		clerks = findGroupUsersByRole(order.GroupID, models.RoleClerk)
	}
	if len(clerks) == 0 && isHeadAssignGroup(order.GroupID) {
		clerks = findGroupUsersByRole(order.GroupID, models.RoleStaff)
	}
	term := documentTerm(order.DocumentCategory)
	createAndPushNotifications(
		clerks,
		userID,
		&order.ID,
		ws.EventOrderCreated,
		fmt.Sprintf("%sใหม่จาก %s", term, agencyName),
		fmt.Sprintf("%s ส่ง%s %s (%s) รอลงทะเบียนรับ", agencyName, term, order.OrderCode, order.Subject),
		"info",
		"/orders/"+order.ID,
	)
}

func checkOrderAccess(c *gin.Context, order *models.Order, userID string, role models.Role, groupID *string) bool {
	if msg := orderAccessDenial(c, order, userID, role, groupID); msg != "" {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": msg})
		return false
	}
	return true
}

// ── Handlers ──────────────────────────────────────────────────────────

// ListOrders godoc
// @Summary      ดึงรายการคำสั่งและหนังสือราชการ
// @Description  ดึงรายการคำสั่งตามสิทธิ์ของผู้ใช้งานแต่ละบทบาท (AGENCY, CLERK, STAFF, HEAD, DIRECTOR, ADMIN) รองรับการค้นหา ตัวกรองหลายค่า การซ่อนสถานะ และการแบ่งหน้าฝั่งเซิร์ฟเวอร์ (ส่ง all=true เพื่อดึงทั้งหมด)
// @Tags         คำสั่งและหนังสือราชการ
// @Produce      json
// @Security     ApiKeyAuth
// @Param        search            query     string  false  "คำค้นหา (รหัสติดตาม, เลขที่คำสั่ง, ชื่อเรื่อง, ชื่อหน่วยงาน หรือเลขบัตรในข้อมูล)"
// @Param        status            query     string  false  "กรองสถานะ (ระบุซ้ำหรือคั่นด้วยจุลภาคได้ เช่น DRAFT,RECEIVED)"
// @Param        excludeStatus     query     string  false  "สถานะที่ต้องการซ่อนออก (เช่น PROPOSED)"
// @Param        documentCategory  query     string  false  "กรองรูปแบบเอกสาร (ORDER, REQUEST, MEETING_MINUTES, OTHER)"
// @Param        orderType         query     string  false  "กรองประเภทคำสั่ง (เช่น วิทยฐานะ)"
// @Param        unitId            query     string  false  "กรองรหัสหน่วยงาน (UUID)"
// @Param        groupId           query     string  false  "กรองรหัสกลุ่มงาน (UUID สำหรับ ADMIN/DIRECTOR)"
// @Param        unassigned        query     string  false  "กำหนดเป็น true เพื่อดูเฉพาะรายการที่รอมอบหมายงาน (สำหรับ HEAD)"
// @Param        from              query     string  false  "วันที่เริ่มต้น (YYYY-MM-DD)"
// @Param        to                query     string  false  "วันที่สิ้นสุด (YYYY-MM-DD)"
// @Param        page              query     int     false  "หมายเลขหน้า (เริ่มจาก 1)"
// @Param        pageSize          query     int     false  "จำนวนรายการต่อหน้า (ค่าเริ่มต้น 24, สูงสุด 100)"
// @Param        limit             query     int     false  "ชื่อเรียกแทน pageSize"
// @Param        all               query     string  false  "กำหนดเป็น true เพื่อดึงข้อมูลทั้งหมดโดยไม่แบ่งหน้า (เช่น ส่งออก Excel)"
// @Success      200               {object}  OrdersListResponse  "รายการคำสั่งและข้อมูลการแบ่งหน้า"
// @Failure      401               {object}  ErrorResponse       "ยังไม่ได้เข้าสู่ระบบ"
// @Router       /orders [get]
func ListOrders(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	search := strings.TrimSpace(c.Query("search"))

	query := db.DB.Model(&models.Order{}).
		Joins("LEFT JOIN agencies ON agencies.id = orders.unit_id AND agencies.deleted_at IS NULL").
		Where("orders.deleted_at IS NULL").
		Preload("Unit").Preload("Unit.Group").Preload("AssignedTo").
		Preload("StatusHistory", func(tx *gorm.DB) *gorm.DB {
			return tx.Where("to_status = ?", models.StatusReceived).Order("created_at DESC")
		})

	query = scopeOrdersQuery(query, userID, role, groupID, middleware.GetAgencyID(c), strings.TrimSpace(c.Query("groupId")))
	if role == models.RoleHead && groupID != nil && c.Query("unassigned") == "true" {
		query = query.Where("orders.status = ? AND orders.assigned_to_id IS NULL", models.StatusReceived)
	}

	if statuses := parseMultiQuery(c, "status"); len(statuses) > 0 {
		query = query.Where("orders.status IN ?", statuses)
	} else if excluded := parseMultiQuery(c, "excludeStatus"); len(excluded) > 0 {
		query = query.Where("orders.status NOT IN ?", excluded)
	}
	if cats := parseMultiQuery(c, "documentCategory"); len(cats) > 0 {
		upper := make([]string, 0, len(cats))
		for _, cat := range cats {
			upper = append(upper, strings.ToUpper(cat))
		}
		query = query.Where("orders.document_category IN ?", upper)
	}
	if ots := parseMultiQuery(c, "orderType"); len(ots) > 0 {
		query = query.Where("orders.order_type IN ?", ots)
	}
	if unitIDs := parseMultiQuery(c, "unitId"); len(unitIDs) > 0 {
		query = query.Where("orders.unit_id IN ?", unitIDs)
	}
	if from := strings.TrimSpace(c.Query("from")); from != "" {
		query = query.Where("orders.created_at >= ?", from)
	}
	if to := strings.TrimSpace(c.Query("to")); to != "" {
		query = query.Where("orders.created_at < (?::date + INTERVAL '1 day')", to)
	}

	var searchOrder *clause.Expr
	if search != "" {
		like := "%" + search + "%"
		prefix := search + "%"
		jsonSearch := fmt.Sprintf(`%%"idCard": "%s"%%`, search) // Pre-format for JSON matching
		// order_code = รหัสติดตามที่ AGENCY ได้หลังส่งเข้าระบบ; order_no = เลขที่บนเอกสาร
		query = query.Where(`
			orders.order_code ILIKE ? OR
			orders.order_no ILIKE ? OR
			orders.subject ILIKE ? OR
			orders.data::text ILIKE ? OR
			EXISTS (
				SELECT 1 FROM agencies a
				WHERE a.id = orders.unit_id
				  AND a.deleted_at IS NULL
				  AND (a.unit_name ILIKE ? OR a.short_name ILIKE ?)
			)`,
			like, like, like, like, like, like,
		)
		searchOrder = &clause.Expr{
			SQL: `CASE
				WHEN orders.order_code = ? THEN 0
				WHEN orders.order_code ILIKE ? THEN 1
				WHEN orders.order_no ILIKE ? THEN 2
				WHEN orders.data::text ILIKE ? THEN 3
				ELSE 4
			END`,
			Vars: []any{search, prefix, like, jsonSearch},
		}
	}

	pg := parseOrderPaginationParams(c.Query("page"), c.Query("pageSize"), c.Query("limit"), c.Query("all"))

	var total int64
	if pg.Enabled {
		if err := query.Session(&gorm.Session{}).Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถนับจำนวนคำสั่งได้"})
			return
		}
	}

	if searchOrder != nil {
		query = query.Order(*searchOrder)
	}
	query = query.Order("orders.created_at DESC")

	var orders []models.Order
	if !pg.Enabled {
		if err := query.Find(&orders).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงข้อมูลคำสั่งได้"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"success": true, "data": orders})
		return
	}

	if err := query.Offset(pg.Offset).Limit(pg.PageSize).Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงข้อมูลคำสั่งได้"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"data":       orders,
		"pagination": buildOrderPaginationMeta(pg.Page, pg.PageSize, total),
	})
}

func GetOrder(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	id := c.Param("id")
	var order models.Order
	if err := db.DB.Preload("Unit").Preload("Unit.Group").Preload("AssignedTo").
		Preload("StatusHistory", func(tx *gorm.DB) *gorm.DB { return tx.Order("created_at DESC") }).
		First(&order, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	if !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}
	fillStatusHistoryActors(order.StatusHistory)

	var data OrderDataSchema
	if err := json.Unmarshal([]byte(order.Data), &data); err == nil {
		for i, item := range data.AttachedItems {
			decID, decErr := utils.Decrypt(item.IDCard)
			if decErr != nil && item.IDCard != "" {
				log.Printf("GetOrder %s: cannot decrypt idCard of attached item %d: %v", order.ID, i, decErr)
			}
			data.AttachedItems[i].IDCard = decID
		}
		decJson, _ := json.Marshal(data)
		order.Data = string(decJson)
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": order})
}

func createOrder(c *gin.Context, database *gorm.DB, input createOrderInput) (*models.Order, func()) {
	userID, role, groupID := middleware.GetClaims(c)
	if role == models.RoleStaff && !hasClerkPrivilege(role, groupID) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์สร้างคำสั่ง (เฉพาะ CLERK หรือ STAFF กลุ่มงานที่ 3)"})
		return nil, nil
	}
	if role == models.RoleAgency {
		// Registration numbers are assigned by CLERK on receipt, never by the agency.
		clearOfficeRegistrationInput(&input)
	}

	if role == models.RoleAgency {
		agencyID := middleware.GetAgencyID(c)
		if agencyID == nil || *agencyID == "" {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่พบข้อมูลหน่วยงานของผู้ใช้งาน"})
			return nil, nil
		}
		input.UnitID = *agencyID
	} else {
		input.UnitID = strings.TrimSpace(input.UnitID)
		if input.UnitID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุหน่วยงาน"})
			return nil, nil
		}
	}

	var agency models.Agency
	if err := db.DB.First(&agency, "id = ?", input.UnitID).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่พบหน่วยงาน"})
		return nil, nil
	}

	if (hasClerkPrivilege(role, groupID) || role == models.RoleHead) && (groupID == nil || agency.GroupID == nil || *agency.GroupID != *groupID) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่สามารถสร้างคำสั่งสำหรับหน่วยงานนอกกลุ่มของคุณ"})
		return nil, nil
	}

	status := models.StatusDraft
	if role != models.RoleAgency && input.Status != nil && *input.Status == string(models.StatusReceived) {
		status = models.StatusReceived
	}

	resolved, validationErr := resolveAndValidateOrderInput(&input, status == models.StatusDraft, role == models.RoleAgency)
	if validationErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": validationErr})
		return nil, nil
	}

	jsonData, err := buildOrderData(input, resolved, "")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เตรียมข้อมูลไม่สำเร็จ"})
		return nil, nil
	}

	witthayatanaJSON := marshalWitthayatanaDetails(input, resolved)
	criteriaCircular := resolveOrderCriteria(input, resolved)
	personCount := resolveOrderPersonCount(input, resolved)
	codeYear := time.Now().Year()
	if resolved.OrderDate != nil {
		codeYear = resolved.OrderDate.Year()
	} else if resolved.DateMission != nil {
		codeYear = resolved.DateMission.Year()
	}

	// Order codes come from a per-agency sequence. Two concurrent creates can pick the
	// same code; the loser gets a unique violation, so the whole transaction is retried
	// and the next attempt sees the winner's row. The order and its first history row
	// are written together, so a failure leaves neither behind.
	var order models.Order
	const maxCodeAttempts = 5
	var txErr error
	for attempt := 0; attempt < maxCodeAttempts; attempt++ {
		txErr = database.Transaction(func(tx *gorm.DB) error {
			var count int64
			if err := tx.Unscoped().Model(&models.Order{}).Where("unit_id = ?", agency.ID).Count(&count).Error; err != nil {
				return err
			}
			seq := count + 1
			docLetter := models.OrderCodeCategoryLetter(resolved.Category)
			var orderCode string
			for {
				orderCode = fmt.Sprintf("oCMD-%s-%02d-%s-%04d", docLetter, (codeYear+543)%100, agency.AffiliationCode, seq)
				var exists int64
				if err := tx.Unscoped().Model(&models.Order{}).Where("order_code = ?", orderCode).Count(&exists).Error; err != nil {
					return err
				}
				if exists == 0 {
					break
				}
				seq++
			}

			order = models.Order{
				BatchID:             normalizeOptionalStrPtr(input.BatchID),
				UnitID:              input.UnitID,
				OrderCode:           orderCode,
				DocumentCategory:    resolved.Category,
				OrderNo:             resolved.OrderNo,
				OrderDate:           resolved.OrderDate,
				Subject:             strings.TrimSpace(input.Subject),
				Affiliation:         agency.ParentAffiliation,
				OrderType:           resolved.OrderType,
				OrderTypeID:         resolved.OrderTypeID,
				CriteriaCircular:    criteriaCircular,
				PersonCount:         personCount,
				Status:              status,
				Data:                jsonData,
				WitthayatanaDetails: witthayatanaJSON,
				MainFileToken:       resolved.MainToken,
				AttachmentTokens:    input.AttachmentTokens,
				CreatedByID:         &userID,
				GroupID:             agency.GroupID,
			}
			if err := tx.Create(&order).Error; err != nil {
				return err
			}
			if err := MarkFilesLinked(tx, order.ID, order.MainFileToken, order.AttachmentTokens); err != nil {
				return err
			}
			return tx.Create(&models.StatusHistory{OrderID: order.ID, ToStatus: status, ChangedBy: userID}).Error
		})
		if txErr == nil || !isUniqueViolation(txErr) {
			break
		}
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไม่สำเร็จ"})
		return nil, nil
	}

	return &order, func() {
		groupStr := ""
		if order.GroupID != nil {
			groupStr = *order.GroupID
		}
		if role == models.RoleAgency {
			notifyAgencySubmittedOrder(userID, agency.ID, agency.UnitName, &order)
		} else if status == models.StatusReceived {
			// CLERK paper-intake follows HEAD_ASSIGN first so HEAD gets notified to assign.
			heads := findGroupUsersByRole(order.GroupID, models.RoleHead)
			term := documentTerm(order.DocumentCategory)
			createAndPushNotifications(
				heads,
				userID,
				&order.ID,
				ws.EventOrderCreated,
				fmt.Sprintf("%sลงทะเบียนรับใหม่ รอมอบหมาย", term),
				fmt.Sprintf("%s %s จาก %s ลงทะเบียนรับแล้ว รอหัวหน้ากลุ่มมอบหมายงาน", term, order.OrderCode, agency.UnitName),
				"warning",
				"/assignments",
			)
		}
		ws.EmitToGroup(groupStr, ws.EventOrderCreated, gin.H{
			"orderId":   order.ID,
			"orderCode": order.OrderCode,
			"status":    order.Status,
		})

	}
}

func CreateOrder(c *gin.Context) {
	var input createOrderInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	order, notify := createOrder(c, db.DB, input)
	if order == nil {
		return
	}
	notify()
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": order})
}

type batchSubmission struct {
	Items []createOrderInput `json:"items" binding:"required,min=1"`
}

// SubmitDraft godoc
// @Summary ยืนยันคำสั่งทั้งร่างพร้อมกัน ส่งซ้ำด้วยข้อมูลเดิมจะได้เลขเดิม
// @Security ApiKeyAuth
// @Accept json
// @Produce json
// @Param id path string true "Draft ID"
// @Param body body batchSubmission true "Orders"
// @Success 200 {object} SubmissionResult
// @Failure 409 {object} ErrorResponse
// @Router /order-drafts/{id}/submit [post]
func SubmitDraft(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}
	var request batchSubmission
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(400, gin.H{"success": false, "message": "ข้อมูลไม่ครบ"})
		return
	}
	raw, err := json.Marshal(request.Items)
	if err != nil {
		c.AbortWithStatus(400)
		return
	}
	digest := fmt.Sprintf("%x", sha256.Sum256(raw))
	var codes []string
	var submittedAt time.Time
	var callbacks []func()
	conflict := errors.New("draft conflict")
	err = db.DB.Transaction(func(tx *gorm.DB) error {
		var draft models.OrderDraft
		// Include completed drafts only for scoped, identical retries.
		if err := scopeDraftQuery(tx.Unscoped(), caller).Clauses(clause.Locking{Strength: "UPDATE"}).First(&draft, "id = ?", c.Param("id")).Error; err != nil {
			return err
		}
		if draft.SubmittedAt != nil {
			if draft.SubmissionHash != digest || draft.UpdatedByID != caller.userID {
				return conflict
			}
			submittedAt = *draft.SubmittedAt
			return json.Unmarshal([]byte(draft.SubmissionCodes), &codes)
		}
		if draft.DeletedAt.Valid {
			return conflict
		}
		for _, item := range request.Items {
			item.BatchID = &draft.ID
			order, notify := createOrder(c, tx, item)
			if order == nil {
				return conflict
			}
			codes = append(codes, order.OrderCode)
			callbacks = append(callbacks, notify)
		}
		encoded, err := json.Marshal(codes)
		if err != nil {
			return err
		}
		submittedAt = time.Now().UTC().Truncate(time.Microsecond)
		if err := tx.Model(&draft).Updates(map[string]any{"submitted_at": submittedAt, "submitted_batch_id": draft.ID, "submission_hash": digest, "submission_codes": string(encoded), "updated_by_id": caller.userID, "deleted_by_id": caller.userID}).Error; err != nil {
			return err
		}
		return tx.Delete(&draft).Error
	})
	if err != nil {
		if c.Writer.Written() {
			return
		}
		if errors.Is(err, conflict) || errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(409, gin.H{"success": false, "message": "ร่างถูกส่งแล้วหรือไม่พร้อมใช้งาน กรุณาตรวจสอบรายการ"})
			return
		}
		log.Printf("submit draft: %v", err)
		c.JSON(500, gin.H{"success": false, "message": "ส่งไม่สำเร็จ กรุณาลองอีกครั้ง"})
		return
	}
	for _, notify := range callbacks {
		notify()
	}
	c.JSON(200, SubmissionResult{Success: true, Codes: codes, SubmittedAt: submittedAt.UTC()})
}

func UpdateOrder(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	if role == models.RoleStaff && !hasClerkPrivilege(role, groupID) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์แก้ไขคำสั่ง"})
		return
	}
	id := c.Param("id")
	var input createOrderInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}
	if role == models.RoleAgency {
		// Registration numbers are assigned by CLERK on receipt, never by the agency.
		clearOfficeRegistrationInput(&input)
	}

	if role == models.RoleAgency {
		agencyID := middleware.GetAgencyID(c)
		if agencyID == nil || *agencyID == "" {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่พบข้อมูลหน่วยงานของผู้ใช้งาน"})
			return
		}
		input.UnitID = *agencyID
	} else {
		input.UnitID = strings.TrimSpace(input.UnitID)
		if input.UnitID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุหน่วยงาน"})
			return
		}
	}

	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	if !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}

	if role == models.RoleAgency {
		// Keep whatever CLERK registered; the agency can neither set nor wipe these values.
		keepOfficeRegistration(&input, order.Data)
	}

	prevStatus := order.Status
	status := order.Status
	var agencyNotePtr *string
	if role == models.RoleAgency {
		switch order.Status {
		case models.StatusDraft:
			status = models.StatusDraft
		case models.StatusRequestingInfo:
			if input.SubmitAdditionalInfo {
				status = models.StatusInfoReceived
			} else {
				status = models.StatusRequestingInfo
			}
			agencyNotePtr = normalizeOptionalStrPtr(input.AgencyNote)
		default:
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่สามารถแก้ไขได้เนื่องจากเจ้าหน้าที่ ก.ค.ศ. รับเรื่องเข้าสู่ระบบแล้ว (ดูข้อมูลได้อย่างเดียว)"})
			return
		}
	} else if input.Status != nil && *input.Status == string(models.StatusReceived) && order.Status == models.StatusDraft {
		status = models.StatusReceived
	}

	resolved, validationErr := resolveAndValidateOrderInput(&input, status == models.StatusDraft, role == models.RoleAgency)
	if validationErr != "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": validationErr})
		return
	}

	var existingData OrderDataSchema
	_ = json.Unmarshal([]byte(order.Data), &existingData)

	jsonData, err := buildOrderData(input, resolved, existingData.AuditNotes)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เตรียมข้อมูลไม่สำเร็จ"})
		return
	}

	attachmentTokensJSON, err := marshalTokenListJSON(input.AttachmentTokens)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เตรียมข้อมูลไฟล์แนบไม่สำเร็จ"})
		return
	}

	witthayatanaJSON := marshalWitthayatanaDetails(input, resolved)
	criteriaCircular := resolveOrderCriteria(input, resolved)
	personCount := resolveOrderPersonCount(input, resolved)
	updates := map[string]any{
		"unit_id":              input.UnitID,
		"document_category":    resolved.Category,
		"order_no":             resolved.OrderNo,
		"order_date":           resolved.OrderDate,
		"subject":              strings.TrimSpace(input.Subject),
		"affiliation":          order.Affiliation,
		"order_type":           resolved.OrderType,
		"order_type_id":        resolved.OrderTypeID,
		"criteria_circular":    criteriaCircular,
		"person_count":         personCount,
		"main_file_token":      resolved.MainToken,
		"attachment_tokens":    attachmentTokensJSON,
		"data":                 jsonData,
		"witthayatana_details": witthayatanaJSON,
		"status":               status,
	}

	// The update, the agency note and the history row commit together. The update only
	// applies if the status is still the one this request read, so two concurrent edits
	// cannot both record a transition from the same starting status.
	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&order).Where("status = ?", prevStatus).Updates(updates)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return errStateConflict
		}
		if err := MarkFilesLinked(tx, order.ID, resolved.MainToken, input.AttachmentTokens); err != nil {
			return err
		}
		if agencyNotePtr != nil {
			if err := tx.Create(&models.OrderNote{
				OrderID:   order.ID,
				AuthorID:  userID,
				Content:   *agencyNotePtr,
				IsPrivate: false,
			}).Error; err != nil {
				return err
			}
		}
		if status != prevStatus || agencyNotePtr != nil {
			return tx.Create(&models.StatusHistory{
				OrderID:    order.ID,
				FromStatus: &prevStatus,
				ToStatus:   status,
				ChangedBy:  userID,
				Note:       agencyNotePtr,
			}).Error
		}
		return nil
	})
	if errors.Is(txErr, errStateConflict) {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "สถานะคำสั่งถูกเปลี่ยนแปลงโดยผู้อื่น กรุณาโหลดข้อมูลใหม่"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตไม่สำเร็จ"})
		return
	}

	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}
	if status == models.StatusInfoReceived && prevStatus != models.StatusInfoReceived {
		var recipients []string
		if order.AssignedToID != nil {
			recipients = append(recipients, *order.AssignedToID)
		}
		recipients = append(recipients, findAgencyStaffByRole(order.UnitID, models.RoleStaff)...)
		term := documentTerm(order.DocumentCategory)
		createAndPushNotifications(
			recipients,
			userID,
			&order.ID,
			ws.EventStatusChanged,
			"หน่วยงานส่งข้อมูลเพิ่มเติมแล้ว",
			fmt.Sprintf("%s %s มีการส่งเอกสาร/ข้อมูลเพิ่มเติมเพื่อตรวจสอบต่อ", term, order.OrderCode),
			"info",
			"/orders/"+order.ID,
		)
	}
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  status,
	})

	c.JSON(http.StatusOK, gin.H{"success": true, "data": order})
}

func UpdateOrderStatus(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	id := c.Param("id")
	var input updateStatusInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	var order models.Order
	if err := db.DB.First(&order, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	if !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}

	toStatus := models.OrderStatus(input.Status)
	isStaffScoped := !middleware.HasAnyRole(c, models.RoleAdmin, models.RoleDirector, models.RoleHead) &&
		middleware.HasRole(c, models.RoleStaff)
	if isStaffScoped {
		if order.AssignedToID == nil || *order.AssignedToID != userID {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ต้องได้รับมอบหมายงานจากหัวหน้ากลุ่มก่อนจึงจะดำเนินการได้"})
			return
		}
		if order.Status == models.StatusReceived || order.Status == models.StatusAssigned {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "กรุณากดรับงานก่อนเริ่มดำเนินการตรวจสอบ"})
			return
		}
		if toStatus == models.StatusRequestingInfo {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "การขอข้อมูลเพิ่มเติมจากหน่วยงานต้องส่งผ่านคำขอข้อมูลเพิ่มเติมเพื่อให้หัวหน้ากลุ่มอนุมัติก่อน"})
			return
		}
	}

	fromStatus := order.Status
	// A repeated request for the status the order already has is a no-op, so a client
	// retry does not add a second history row.
	if fromStatus == toStatus {
		c.JSON(http.StatusOK, gin.H{"success": true})
		return
	}
	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&order).Where("status = ?", fromStatus).Update("status", toStatus)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return errStateConflict
		}
		return tx.Create(&models.StatusHistory{OrderID: order.ID, FromStatus: &fromStatus, ToStatus: toStatus, ChangedBy: userID, Note: input.Note}).Error
	})
	if errors.Is(txErr, errStateConflict) {
		var current models.Order
		if err := db.DB.Select("status").First(&current, "id = ?", order.ID).Error; err == nil && current.Status == toStatus {
			c.JSON(http.StatusOK, gin.H{"success": true})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "สถานะคำสั่งถูกเปลี่ยนแปลงโดยผู้อื่น กรุณาโหลดข้อมูลใหม่"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตสถานะไม่สำเร็จ"})
		return
	}

	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}
	term := documentTerm(order.DocumentCategory)
	switch toStatus {
	case models.StatusRequestingInfo:
		recipients := append(findAgencyUsers(order.UnitID), findAgencyStaffByRole(order.UnitID, models.RoleClerk)...)
		createAndPushNotifications(
			recipients,
			userID,
			&order.ID,
			ws.EventStatusChanged,
			"ขอข้อมูลเพิ่มเติม",
			fmt.Sprintf("%s %s ต้องการเอกสารหรือข้อมูลเพิ่มเติมจากหน่วยงาน", term, order.OrderCode),
			"warning",
			"/orders/"+order.ID,
		)
	case models.StatusInfoReceived:
		var recipients []string
		if order.AssignedToID != nil {
			recipients = append(recipients, *order.AssignedToID)
		}
		recipients = append(recipients, findAgencyStaffByRole(order.UnitID, models.RoleStaff)...)
		createAndPushNotifications(
			recipients,
			userID,
			&order.ID,
			ws.EventStatusChanged,
			"ได้รับข้อมูลเพิ่มเติมแล้ว",
			fmt.Sprintf("%s %s ได้รับข้อมูลเพิ่มเติมครบถ้วนแล้ว พร้อมตรวจสอบต่อ", term, order.OrderCode),
			"info",
			"/orders/"+order.ID,
		)
	case models.StatusAuditFinished:
		createAndPushNotifications(
			findGroupUsersByRole(order.GroupID, models.RoleHead),
			userID,
			&order.ID,
			ws.EventStatusChanged,
			fmt.Sprintf("ตรวจสอบ%sแล้วเสร็จ", term),
			fmt.Sprintf("%s %s เสร็จสิ้นการตรวจสอบข้อมูลแล้ว", term, order.OrderCode),
			"success",
			"/orders/"+order.ID,
		)
	case models.StatusWaitingApproval:
		recipients := append(findGroupUsersByRole(order.GroupID, models.RoleHead), findDirectorUsers()...)
		createAndPushNotifications(
			recipients,
			userID,
			&order.ID,
			ws.EventStatusChanged,
			fmt.Sprintf("%sรอความเห็นชอบ", term),
			fmt.Sprintf("%s %s อยู่ในขั้นตอนขอความเห็นชอบและรอประชุม", term, order.OrderCode),
			"info",
			"/orders/"+order.ID,
		)
	case models.StatusProposed:
		recipients := append(findAgencyUsers(order.UnitID), findAgencyStaffByRole(order.UnitID, models.RoleClerk)...)
		recipients = append(recipients, findGroupUsersByRole(order.GroupID, models.RoleHead)...)
		createAndPushNotifications(
			recipients,
			userID,
			&order.ID,
			ws.EventStatusChanged,
			"เสนอ อ.ก.ค.ศ. แล้ว",
			fmt.Sprintf("%s %s ดำเนินการแล้วเสร็จและเสนอ อ.ก.ค.ศ. เรียบร้อยแล้ว", term, order.OrderCode),
			"success",
			"/orders/"+order.ID,
		)
	}
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  toStatus,
	})

	c.JSON(http.StatusOK, gin.H{"success": true})
}

// POST /api/orders/:id/receive — CLERK/mapped STAFF registers incoming receipt numbers & date to transition DRAFT -> RECEIVED
func ReceiveOrder(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	id := c.Param("id")
	var input receiveOrderInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	bookNoOtepc := strings.TrimSpace(input.BookNoOtepc)
	bookNoMission := strings.TrimSpace(input.BookNoMission)
	dateMissionStr := strings.TrimSpace(input.DateMission)
	if dateMissionStr == "" {
		dateMissionStr = strings.TrimSpace(input.DateOtepc)
	}
	if bookNoMission == "" || dateMissionStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุเลขรับ ภต. และวันที่ลงรับ ภต."})
		return
	}
	parsedDate, err := parseFlexibleDate(dateMissionStr)
	if err != nil || parsedDate == nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รูปแบบวันที่ลงรับไม่ถูกต้อง"})
		return
	}
	formattedDate := parsedDate.Format("2006-01-02")

	var order models.Order
	if err := db.DB.First(&order, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}

	isMappedStaff := false
	if role == models.RoleStaff {
		var cnt int64
		if err := db.DB.Model(&models.StaffAgency{}).
			Where("user_id = ? AND agency_id = ? AND deleted_at IS NULL", userID, order.UnitID).
			Count(&cnt).Error; err == nil && cnt > 0 {
			isMappedStaff = true
		}
	}
	if role != models.RoleAdmin && role != models.RoleHead && !hasClerkPrivilege(role, groupID) && !isMappedStaff {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ลงทะเบียนรับหนังสือ (เฉพาะ CLERK หรือ STAFF ที่รับผิดชอบหน่วยงาน)"})
		return
	}

	if !isMappedStaff && !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}

	if order.Status != models.StatusDraft {
		if order.Status == models.StatusReceived && receivedWith(order.Data, bookNoOtepc, formattedDate) {
			c.JSON(http.StatusOK, gin.H{"success": true, "receivedCount": 1, "message": "ลงทะเบียนรับหนังสือเรียบร้อยแล้ว"})
			return
		}
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "สามารถลงทะเบียนรับได้เฉพาะรายการที่รอลงทะเบียนรับเท่านั้น"})
		return
	}

	var agency models.Agency
	_ = db.DB.Where("id = ?", order.UnitID).First(&agency).Error
	unitLabel := agency.UnitName
	if unitLabel == "" {
		unitLabel = "หน่วยงาน"
	}

	finalStatus := models.StatusReceived
	staffIDs := findAgencyStaffByRole(order.UnitID, models.RoleStaff)

	noteText := fmt.Sprintf("ลงทะเบียนรับหนังสือ เลขรับ ภต. %s วันที่ %s", bookNoMission, formattedDate)
	if bookNoOtepc != "" {
		noteText = fmt.Sprintf("ลงทะเบียนรับหนังสือ ก.ค.ศ. %s / ภต. %s วันที่ %s", bookNoOtepc, bookNoMission, formattedDate)
	}
	if input.Note != nil && strings.TrimSpace(*input.Note) != "" {
		noteText = noteText + " — " + strings.TrimSpace(*input.Note)
	}

	applyReceiveData := func(rawData string) (string, error) {
		var dataMap map[string]any
		if err := json.Unmarshal([]byte(rawData), &dataMap); err != nil || dataMap == nil {
			dataMap = map[string]any{}
		}
		if bookNoOtepc != "" {
			dataMap["bookNoOtepc"] = bookNoOtepc
		}
		dataMap["bookNoMission"] = bookNoMission
		dataMap["dateMission"] = formattedDate
		if strings.TrimSpace(input.DateOtepc) != "" {
			dataMap["dateOtepc"] = formattedDate
		}
		b, err := json.Marshal(dataMap)
		return string(b), err
	}

	var receivedCount int
	txErr := db.DB.Transaction(func(tx *gorm.DB) error {
		targets := []models.Order{order}
		if input.ReceiveBatch && order.BatchID != nil && strings.TrimSpace(*order.BatchID) != "" {
			var siblings []models.Order
			if err := tx.Where("batch_id = ? AND unit_id = ? AND status = ? AND id != ? AND deleted_at IS NULL",
				*order.BatchID, order.UnitID, models.StatusDraft, order.ID).Find(&siblings).Error; err != nil {
				return err
			}
			targets = append(targets, siblings...)
		}

		for _, target := range targets {
			updatedJSON, err := applyReceiveData(target.Data)
			if err != nil {
				return err
			}
			fromStatus := target.Status
			res := tx.Model(&models.Order{}).
				Where("id = ? AND status = ?", target.ID, models.StatusDraft).
				Updates(map[string]any{
					"status": finalStatus,
					"data":   updatedJSON,
				})
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				if target.ID == order.ID {
					return errStateConflict
				}
				continue
			}
			if err := tx.Create(&models.StatusHistory{
				OrderID:    target.ID,
				FromStatus: &fromStatus,
				ToStatus:   models.StatusReceived,
				ChangedBy:  userID,
				Note:       &noteText,
			}).Error; err != nil {
				return err
			}
			receivedCount++
		}
		return nil
	})
	if errors.Is(txErr, errStateConflict) {
		var current models.Order
		if err := db.DB.Select("status", "data").First(&current, "id = ?", order.ID).Error; err == nil &&
			current.Status == models.StatusReceived &&
			receivedWith(current.Data, bookNoOtepc, formattedDate) {
			c.JSON(http.StatusOK, gin.H{"success": true, "receivedCount": 1, "message": "ลงทะเบียนรับหนังสือเรียบร้อยแล้ว"})
			return
		}
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "รายการนี้ถูกลงทะเบียนรับโดยผู้อื่นแล้ว"})
		return
	}
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลงทะเบียนรับหนังสือไม่สำเร็จ"})
		return
	}

	groupStr := ""
	if order.GroupID != nil {
		groupStr = *order.GroupID
	}
	term := documentTerm(order.DocumentCategory)
	createAndPushNotifications(
		findAgencyUsers(order.UnitID),
		userID,
		&order.ID,
		ws.EventStatusChanged,
		fmt.Sprintf("ลงทะเบียนรับ%sแล้ว", term),
		fmt.Sprintf("%s %s ลงทะเบียนรับเลข ภต. %s แล้ว", term, order.OrderCode, bookNoMission),
		"success",
		"/orders/"+order.ID,
	)
	createAndPushNotifications(
		findGroupUsersByRole(order.GroupID, models.RoleHead),
		userID,
		&order.ID,
		ws.EventStatusChanged,
		fmt.Sprintf("%sลงทะเบียนรับใหม่ รอมอบหมาย", term),
		fmt.Sprintf("%s %s จาก %s ลงทะเบียนรับแล้ว รอหัวหน้ากลุ่มมอบหมายงาน", term, order.OrderCode, unitLabel),
		"warning",
		"/assignments",
	)
	if len(staffIDs) > 0 {
		createAndPushNotifications(
			staffIDs,
			userID,
			&order.ID,
			ws.EventStatusChanged,
			fmt.Sprintf("%sใหม่เข้ากลุ่ม (รอหัวหน้ากลุ่มมอบหมาย)", term),
			fmt.Sprintf("%s · %s %s (%s) ลงทะเบียนรับแล้ว (ดูข้อมูลเท่านั้นจนกว่าหัวหน้ากลุ่มจะมอบหมาย)", unitLabel, term, order.OrderCode, order.Subject),
			"info",
			"/orders/"+order.ID,
		)
	}
	ws.EmitToGroup(groupStr, ws.EventStatusChanged, gin.H{
		"orderId":   order.ID,
		"orderCode": order.OrderCode,
		"toStatus":  finalStatus,
	})

	c.JSON(http.StatusOK, gin.H{
		"success":       true,
		"receivedCount": receivedCount,
		"message":       "ลงทะเบียนรับหนังสือเรียบร้อยแล้ว",
	})
}

// receivedWith reports whether order data already records this receive book number and date.
func receivedWith(data, bookNo, date string) bool {
	var m map[string]any
	if err := json.Unmarshal([]byte(data), &m); err != nil {
		return false
	}
	gotBook, _ := m["bookNoOtepc"].(string)
	gotDate, _ := m["dateOtepc"].(string)
	return gotBook == bookNo && gotDate == date
}

func DeleteOrder(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	id := c.Param("id")
	var order models.Order
	if err := db.DB.First(&order, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบคำสั่ง"})
		return
	}
	if !checkOrderAccess(c, &order, userID, role, groupID) {
		return
	}
	if role == models.RoleAgency && order.Status != models.StatusDraft {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่สามารถลบรายการได้เนื่องจากเจ้าหน้าที่ ก.ค.ศ. รับเรื่องแล้ว"})
		return
	}
	if err := db.DB.Model(&order).Update("deleted_by_id", userID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบข้อมูลไม่สำเร็จ"})
		return
	}
	if err := db.DB.Delete(&order).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบข้อมูลเรียบร้อย"})
}

// GetSLAOverview godoc
// @Summary      รายงานภาพรวมสถานะ SLA ของคำสั่ง
// @Description  สรุปจำนวนคำสั่งที่ยังไม่แล้วเสร็จแยกตามระดับ SLA (ปกติ, ใกล้ครบกำหนด, เกินกำหนด) พร้อมรายการเร่งด่วนสูงสุด 50 รายการ (เฉพาะ ADMIN, DIRECTOR, HEAD)
// @Tags         รายงานและสถิติ
// @Produce      json
// @Security     ApiKeyAuth
// @Param        groupId  query     string  false  "กรองรหัสกลุ่มงาน (UUID สำหรับ ADMIN/DIRECTOR)"
// @Success      200      {object}  SLAOverviewResponse  "ข้อมูลสรุป SLA และรายการเร่งด่วน"
// @Failure      401      {object}  ErrorResponse        "ยังไม่ได้เข้าสู่ระบบ"
// @Failure      403      {object}  ErrorResponse        "ไม่มีสิทธิ์เข้าถึง"
// @Router       /orders/sla [get]
func GetSLAOverview(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	baseQ := db.DB.Model(&models.Order{}).
		Joins("LEFT JOIN agencies ON agencies.id = orders.unit_id AND agencies.deleted_at IS NULL").
		Where("orders.deleted_at IS NULL").
		Where("orders.status NOT IN (?, ?)", models.StatusDraft, models.StatusProposed)
	baseQ = scopeOrdersQuery(baseQ, userID, role, groupID, nil, strings.TrimSpace(c.Query("groupId")))

	var summary struct {
		Normal  int64 `gorm:"column:normal"`
		NearDue int64 `gorm:"column:near_due"`
		Overdue int64 `gorm:"column:overdue"`
	}
	if err := baseQ.Session(&gorm.Session{}).
		Select(
			"COALESCE(SUM(CASE WHEN orders.sla_status = 'OVERDUE' THEN 1 ELSE 0 END), 0) AS overdue, " +
				"COALESCE(SUM(CASE WHEN orders.sla_status = 'NEAR_DUE' THEN 1 ELSE 0 END), 0) AS near_due, " +
				"COALESCE(SUM(CASE WHEN orders.sla_status NOT IN ('OVERDUE', 'NEAR_DUE') OR orders.sla_status IS NULL THEN 1 ELSE 0 END), 0) AS normal",
		).
		Scan(&summary).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถสรุปข้อมูล SLA ได้"})
		return
	}

	var orders []models.Order
	if err := baseQ.Session(&gorm.Session{}).
		Preload("Unit").
		Order("orders.due_date ASC NULLS LAST").
		Limit(50).
		Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงข้อมูล SLA ได้"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"summary": gin.H{
				"normal":  summary.Normal,
				"nearDue": summary.NearDue,
				"overdue": summary.Overdue,
			},
			"orders": orders,
		},
	})
}

func ptrToString(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
func timePtrToString(t *time.Time) string {
	if t == nil {
		return ""
	}
	return t.Format("2006-01-02")
}
func strPtr(s string) *string { return &s }

func resolveWitthayatanaCriteria(positionTitle string) string {
	switch strings.TrimSpace(positionTitle) {
	case "ครู":
		return "ว.9/2564"
	case "รองผู้อำนวยการสถานศึกษา", "ผู้อำนวยการสถานศึกษา":
		return "ว.10/2564"
	case "ศึกษานิเทศก์":
		return "ว.11/2564"
	case "รองผู้อำนวยการเขตพื้นที่การศึกษา",
		"รองผู้อำนวยการสำนักงานเขตพื้นที่การศึกษา",
		"ผู้อำนวยการเขตพื้นที่การศึกษา",
		"ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษา":
		return "ว.12/2564"
	default:
		return ""
	}
}

func resolveOrderCriteria(input createOrderInput, resolved *resolvedOrderFields) string {
	if resolved.Category != models.DocCategoryOrder || resolved.OrderType != "วิทยฐานะ" {
		return ""
	}
	items := normalizeWitthayatanaInput(&input)
	if len(items) > 0 && items[0].CriteriaCircular != "" {
		return items[0].CriteriaCircular
	}
	if c := strings.TrimSpace(input.CriteriaCircular); c != "" {
		return c
	}
	return resolveWitthayatanaCriteria(input.PositionTitle)
}

func resolveOrderPersonCount(input createOrderInput, resolved *resolvedOrderFields) int {
	if resolved.Category == models.DocCategoryOrder && resolved.OrderType == "วิทยฐานะ" {
		items := normalizeWitthayatanaInput(&input)
		if len(items) > 0 {
			total := 0
			for _, it := range items {
				if it.PersonCount > 0 {
					total += it.PersonCount
				}
			}
			if total > 0 {
				return total
			}
		}
	}
	if input.PersonCount > 0 {
		return input.PersonCount
	}
	return 1
}

func normalizeWitthayatanaInput(input *createOrderInput) []WitthayatanaItem {
	if len(input.WitthayatanaItems) > 0 {
		out := make([]WitthayatanaItem, 0, len(input.WitthayatanaItems))
		for _, it := range input.WitthayatanaItems {
			pos := strings.TrimSpace(it.PositionTitle)
			st := strings.TrimSpace(it.AcademicStanding)
			if pos == "" && st == "" && it.PersonCount == 0 {
				continue
			}
			crit := strings.TrimSpace(it.CriteriaCircular)
			if crit == "" {
				crit = resolveWitthayatanaCriteria(pos)
			}
			out = append(out, WitthayatanaItem{
				PositionTitle:    pos,
				AcademicStanding: st,
				PersonCount:      it.PersonCount,
				CriteriaCircular: crit,
			})
		}
		return out
	}
	pos := strings.TrimSpace(input.PositionTitle)
	st := strings.TrimSpace(input.AcademicStanding)
	if pos != "" || st != "" {
		return []WitthayatanaItem{{
			PositionTitle:    pos,
			AcademicStanding: st,
			PersonCount:      1,
			CriteriaCircular: resolveWitthayatanaCriteria(pos),
		}}
	}
	return nil
}

func marshalWitthayatanaDetails(input createOrderInput, resolved *resolvedOrderFields) string {
	if resolved.Category != models.DocCategoryOrder || resolved.OrderType != "วิทยฐานะ" {
		return "[]"
	}
	items := normalizeWitthayatanaInput(&input)
	if len(items) == 0 {
		return "[]"
	}
	b, err := json.Marshal(items)
	if err != nil {
		return "[]"
	}
	return string(b)
}

// fillStatusHistoryActors attaches the name and role of whoever changed each status.
func fillStatusHistoryActors(history []models.StatusHistory) {
	ids := make([]string, 0, len(history))
	for _, h := range history {
		if h.ChangedBy != "" {
			ids = append(ids, h.ChangedBy)
		}
	}
	if len(ids) == 0 {
		return
	}
	var users []models.User
	if err := db.DB.Select("id", "fullname", "role").Where("id IN ?", ids).Find(&users).Error; err != nil {
		log.Printf("fillStatusHistoryActors: %v", err)
		return
	}
	byID := make(map[string]models.StatusActor, len(users))
	for _, u := range users {
		byID[u.ID] = models.StatusActor{Fullname: u.Fullname, Role: u.Role}
	}
	for i := range history {
		if a, ok := byID[history[i].ChangedBy]; ok {
			actor := a
			history[i].ChangedByUser = &actor
		}
	}
}

// clearOfficeRegistrationInput drops the OTEPC receipt number/date, which only CLERK/STAFF may set.
// (BookNoMission/DateMission stay: the agency supplies them itself.)
func clearOfficeRegistrationInput(input *createOrderInput) {
	input.BookNoOtepc = nil
	input.DateOtepc = nil
	input.BookNoMission = ""
	input.DateMission = ""
}

// keepOfficeRegistration restores the stored OTEPC receipt numbers/dates after an agency edit.
func keepOfficeRegistration(input *createOrderInput, storedData string) {
	clearOfficeRegistrationInput(input)
	var stored OrderDataSchema
	if err := json.Unmarshal([]byte(storedData), &stored); err != nil {
		return
	}
	if stored.BookNoOtepc != "" {
		v := stored.BookNoOtepc
		input.BookNoOtepc = &v
	}
	if stored.DateOtepc != "" {
		v := stored.DateOtepc
		input.DateOtepc = &v
	}
	if stored.BookNoMission != "" {
		input.BookNoMission = stored.BookNoMission
	}
	if stored.DateMission != "" {
		input.DateMission = stored.DateMission
	}
}
