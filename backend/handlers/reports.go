package handlers

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

// ── Progress Report ───────────────────────────────────────────────────

type progressOrderRow struct {
	ID           string                 `json:"id"`
	OrderCode    string                 `json:"orderCode"`
	Subject      string                 `json:"subject"`
	UnitName     string                 `json:"unitName"`
	GroupName    string                 `json:"groupName"`
	Status       models.OrderStatus     `json:"status"`
	StatusLabel  string                 `json:"statusLabel"`
	AssigneeName *string                `json:"assigneeName"`
	CreatedAt    time.Time              `json:"createdAt"`
	DaysElapsed  int                    `json:"daysElapsed"`
	History      []models.StatusHistory `json:"statusHistory"`
}

// GET /api/reports/progress
func ProgressReport(c *gin.Context) {
	_, role, groupID := middleware.GetClaims(c)

	if role == models.RoleStaff || role == models.RoleClerk {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ดูรายงาน"})
		return
	}

	q := db.DB.Model(&models.Order{}).
		Preload("Unit").Preload("Unit.Group").
		Preload("AssignedTo").
		Preload("StatusHistory", func(tx *gorm.DB) *gorm.DB {
			return tx.Order("changed_at ASC")
		}).
		Joins("JOIN agencies ON agencies.id = orders.unit_id")

	if role == models.RoleHead && groupID != nil {
		q = q.Where("agencies.group_id = ?", *groupID)
	}

	if g := c.Query("groupId"); g != "" {
		q = q.Where("agencies.group_id = ?", g)
	}
	if s := c.Query("status"); s != "" {
		q = q.Where("orders.status = ?", s)
	}
	if staffID := c.Query("staffId"); staffID != "" {
		q = q.Where("orders.assigned_to_id = ?", staffID)
	}
	if search := c.Query("search"); search != "" {
		like := "%" + search + "%"
		q = q.Where("orders.order_code ILIKE ? OR orders.subject ILIKE ?", like, like)
	}
	if from := c.Query("from"); from != "" {
		if t, err := time.Parse("2006-01-02", from); err == nil {
			q = q.Where("orders.created_at >= ?", t)
		}
	}
	if to := c.Query("to"); to != "" {
		if t, err := time.Parse("2006-01-02", to); err == nil {
			q = q.Where("orders.created_at < ?", t.Add(24*time.Hour))
		}
	}

	var orders []models.Order
	if err := q.Order("orders.created_at DESC").Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}

	now := time.Now()
	rows := make([]progressOrderRow, 0, len(orders))
	for _, o := range orders {
		var assigneeName *string
		if o.AssignedTo != nil {
			assigneeName = &o.AssignedTo.Fullname
		}
		var groupName string
		if o.Unit.Group != nil {
			groupName = o.Unit.Group.GroupName
		}
		rows = append(rows, progressOrderRow{
			ID:           o.ID,
			OrderCode:    o.OrderCode,
			Subject:      o.Subject,
			UnitName:     o.Unit.UnitName,
			GroupName:    groupName,
			Status:       o.Status,
			StatusLabel:  models.StatusLabels[o.Status],
			AssigneeName: assigneeName,
			CreatedAt:    o.CreatedAt,
			DaysElapsed:  int(now.Sub(o.CreatedAt).Hours() / 24),
			History:      o.StatusHistory,
		})
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": rows, "total": len(rows)})
}

// ── Summary Report ────────────────────────────────────────────────────

type groupStat struct {
	GroupID     string `json:"groupId"`
	GroupName   string `json:"groupName"`
	Count       int64  `json:"count"`
	PersonCount int64  `json:"personCount"`
}

type categoryStat struct {
	Category    string `json:"category"`
	Label       string `json:"label"`
	Count       int64  `json:"count"`
	PersonCount int64  `json:"personCount"`
}

type typeStat struct {
	OrderType   string `json:"orderType"`
	Count       int64  `json:"count"`
	PersonCount int64  `json:"personCount"`
}

type staffStatusStat struct {
	Count       int64 `json:"count"`
	PersonCount int64 `json:"personCount"`
}

type staffStat struct {
	StaffID      string                     `json:"staffId"`
	Fullname     string                     `json:"fullname"`
	Total        int64                      `json:"total"`
	TotalPersons int64                      `json:"totalPersons"`
	ByStatus     map[string]staffStatusStat `json:"byStatus"`
}

type myAssignedStat struct {
	Total        int64                      `json:"total"`
	TotalPersons int64                      `json:"totalPersons"`
	ByStatus     map[string]staffStatusStat `json:"byStatus"`
}

type summaryData struct {
	Label           string             `json:"label"`
	From            time.Time          `json:"from"`
	To              time.Time          `json:"to"`
	Total           int64              `json:"total"`
	TotalPersons    int64              `json:"totalPersons"`
	ByStatus        map[string]int64   `json:"byStatus"`
	ByStatusPersons map[string]int64   `json:"byStatusPersons"`
	ByGroup         []groupStat        `json:"byGroup"`
	ByCategory      []categoryStat     `json:"byCategory"`
	ByType          map[string]int64   `json:"byType"`
	ByTypeStats     []typeStat         `json:"byTypeStats"`
	ByStaff         []staffStat        `json:"byStaff,omitempty"`
	MyAssigned      *myAssignedStat    `json:"myAssigned,omitempty"`
}

func currentThaiFiscalQuarter(now time.Time) int {
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	month := now.In(bkk).Month()
	switch {
	case month >= time.October:
		return 1
	case month <= time.March:
		return 2
	case month <= time.June:
		return 3
	default:
		return 4
	}
}

func summaryDateRange(period, yearParam, monthParam, quarterParam string, now time.Time) (from, to time.Time, hasRange bool, label string) {
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	local := now.In(bkk)

	switch period {
	case "all":
		return time.Time{}, time.Time{}, false, "ทั้งหมดทุกปีงบประมาณ"
	case "quarterly":
		yearBE := parseIntQuery(yearParam, currentThaiFiscalYearBE(local))
		yearCE := yearBE - 543
		q := parseIntQuery(quarterParam, currentThaiFiscalQuarter(local))
		if q < 1 {
			q = 1
		} else if q > 4 {
			q = 4
		}
		fiscalBase := time.Date(yearCE-1, time.October, 1, 0, 0, 0, 0, bkk)
		from = fiscalBase.AddDate(0, (q-1)*3, 0)
		to = from.AddDate(0, 3, 0)
		return from, to, true, fmt.Sprintf("ไตรมาส %d ปีงบประมาณ %d", q, yearBE)
	case "yearly":
		yearBE := parseIntQuery(yearParam, currentThaiFiscalYearBE(local))
		yearCE := yearBE - 543
		from = time.Date(yearCE-1, time.October, 1, 0, 0, 0, 0, bkk)
		to = time.Date(yearCE, time.October, 1, 0, 0, 0, 0, bkk)
		return from, to, true, fmt.Sprintf("ปีงบประมาณ %d", yearBE)
	default: // monthly
		yearBE := parseIntQuery(yearParam, local.Year()+543)
		month := parseIntQuery(monthParam, int(local.Month()))
		if month < 1 {
			month = 1
		} else if month > 12 {
			month = 12
		}
		yearCE := yearBE - 543
		from = time.Date(yearCE, time.Month(month), 1, 0, 0, 0, 0, bkk)
		to = from.AddDate(0, 1, 0)
		thaiMonths := []string{"", "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
			"พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
			"กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"}
		label = fmt.Sprintf("%s %d", thaiMonths[month], yearBE)
		return from, to, true, label
	}
}

// GET /api/reports/summary?period=monthly&year=2569&month=12
func SummaryReport(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	if role == models.RoleAgency {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ดูรายงาน"})
		return
	}

	period := c.DefaultQuery("period", "monthly")
	from, to, hasRange, label := summaryDateRange(period, c.Query("year"), c.Query("month"), c.Query("quarter"), time.Now())

	requestedGroupID := strings.TrimSpace(c.Query("groupId"))
	newBaseQuery := func() *gorm.DB {
		q := db.DB.Model(&models.Order{}).
			Joins("LEFT JOIN agencies ON agencies.id = orders.unit_id AND agencies.deleted_at IS NULL").
			Where("orders.deleted_at IS NULL")
		if hasRange {
			q = q.Where("orders.created_at >= ? AND orders.created_at < ?", from, to)
		}
		return scopeOrdersQuery(q, userID, role, groupID, nil, requestedGroupID)
	}

	var totalRow struct {
		Total        int64 `gorm:"column:total"`
		TotalPersons int64 `gorm:"column:total_persons"`
	}
	if err := newBaseQuery().
		Select("COUNT(*) AS total, COALESCE(SUM(orders.person_count), 0) AS total_persons").
		Scan(&totalRow).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลสรุปไม่สำเร็จ"})
		return
	}

	// By status (orders + persons)
	type statusCount struct {
		Status      string `gorm:"column:status"`
		Count       int64  `gorm:"column:count"`
		PersonCount int64  `gorm:"column:person_count"`
	}
	var statusCounts []statusCount
	if err := newBaseQuery().
		Select("orders.status AS status, COUNT(*) AS count, COALESCE(SUM(orders.person_count), 0) AS person_count").
		Group("orders.status").
		Scan(&statusCounts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลสรุปตามสถานะไม่สำเร็จ"})
		return
	}
	byStatus := map[string]int64{}
	byStatusPersons := map[string]int64{}
	for _, s := range statusCounts {
		byStatus[s.Status] = s.Count
		byStatusPersons[s.Status] = s.PersonCount
	}

	// By group (orders + persons)
	type groupCount struct {
		GroupID     string `gorm:"column:group_id"`
		Count       int64  `gorm:"column:count"`
		PersonCount int64  `gorm:"column:person_count"`
	}
	var groupCounts []groupCount
	if err := newBaseQuery().
		Select("COALESCE(agencies.group_id::text, orders.group_id::text, '') AS group_id, COUNT(*) AS count, COALESCE(SUM(orders.person_count), 0) AS person_count").
		Group("COALESCE(agencies.group_id::text, orders.group_id::text, '')").
		Scan(&groupCounts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลสรุปตามกลุ่มงานไม่สำเร็จ"})
		return
	}

	var allGroups []models.Group
	if err := db.DB.Where("deleted_at IS NULL").Find(&allGroups).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลกลุ่มงานไม่สำเร็จ"})
		return
	}
	groupMap := make(map[string]string, len(allGroups))
	for _, g := range allGroups {
		groupMap[g.ID] = g.GroupName
	}

	byGroup := make([]groupStat, 0, len(groupCounts))
	for _, g := range groupCounts {
		name := "ไม่ระบุกลุ่ม"
		if n, ok := groupMap[g.GroupID]; ok {
			name = n
		}
		byGroup = append(byGroup, groupStat{
			GroupID:     g.GroupID,
			GroupName:   name,
			Count:       g.Count,
			PersonCount: g.PersonCount,
		})
	}

	// By document category (orders + persons)
	type catRow struct {
		Category    string `gorm:"column:document_category"`
		Count       int64  `gorm:"column:count"`
		PersonCount int64  `gorm:"column:person_count"`
	}
	var catRows []catRow
	if err := newBaseQuery().
		Select("COALESCE(orders.document_category, 'ORDER') AS document_category, COUNT(*) AS count, COALESCE(SUM(orders.person_count), 0) AS person_count").
		Group("orders.document_category").
		Order("count DESC").
		Scan(&catRows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลสรุปตามรูปแบบเอกสารไม่สำเร็จ"})
		return
	}
	byCategory := make([]categoryStat, 0, len(catRows))
	for _, cr := range catRows {
		byCategory = append(byCategory, categoryStat{
			Category:    cr.Category,
			Label:       categoryLabel(models.DocumentCategory(cr.Category)),
			Count:       cr.Count,
			PersonCount: cr.PersonCount,
		})
	}

	// By order type (orders + persons)
	type typeCount struct {
		OrderType   string `gorm:"column:order_type"`
		Count       int64  `gorm:"column:count"`
		PersonCount int64  `gorm:"column:person_count"`
	}
	var typeCounts []typeCount
	if err := newBaseQuery().
		Select("COALESCE(NULLIF(orders.order_type, ''), 'ไม่ระบุประเภท') AS order_type, COUNT(*) AS count, COALESCE(SUM(orders.person_count), 0) AS person_count").
		Group("COALESCE(NULLIF(orders.order_type, ''), 'ไม่ระบุประเภท')").
		Order("count DESC").
		Scan(&typeCounts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลสรุปตามประเภทคำสั่งไม่สำเร็จ"})
		return
	}
	byType := map[string]int64{}
	byTypeStats := make([]typeStat, 0, len(typeCounts))
	for _, t := range typeCounts {
		byType[t.OrderType] = t.Count
		byTypeStats = append(byTypeStats, typeStat{
			OrderType:   t.OrderType,
			Count:       t.Count,
			PersonCount: t.PersonCount,
		})
	}

	// Per-staff breakdown for HEAD / ADMIN / DIRECTOR
	var byStaff []staffStat
	if role == models.RoleHead || role == models.RoleAdmin || role == models.RoleDirector {
		var staffUsers []models.User
		staffQ := db.DB.Where("deleted_at IS NULL AND is_active = true AND role IN ?", []models.Role{models.RoleStaff, models.RoleHead, models.RoleClerk})
		if role == models.RoleHead {
			if groupID != nil && *groupID != "" {
				staffQ = staffQ.Where("group_id = ?", *groupID)
			} else {
				staffQ = staffQ.Where("1 = 0")
			}
		} else if requestedGroupID != "" {
			staffQ = staffQ.Where("group_id = ?", requestedGroupID)
		}
		if err := staffQ.Order("fullname ASC").Find(&staffUsers).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรายชื่อเจ้าหน้าที่ไม่สำเร็จ"})
			return
		}

		staffIndex := make(map[string]*staffStat, len(staffUsers))
		seenStaff := make(map[string]bool, len(staffUsers))
		for _, u := range staffUsers {
			entry := &staffStat{
				StaffID:  u.ID,
				Fullname: u.Fullname,
				ByStatus: map[string]staffStatusStat{},
			}
			staffIndex[u.ID] = entry
			seenStaff[u.ID] = true
		}

		type staffOrderRow struct {
			AssignedToID string `gorm:"column:assigned_to_id"`
			Fullname     string `gorm:"column:fullname"`
			Status       string `gorm:"column:status"`
			Count        int64  `gorm:"column:count"`
			PersonCount  int64  `gorm:"column:person_count"`
		}
		var staffOrderRows []staffOrderRow
		if err := newBaseQuery().
			Joins("JOIN users u ON u.id = orders.assigned_to_id AND u.deleted_at IS NULL").
			Where("orders.assigned_to_id IS NOT NULL").
			Select("orders.assigned_to_id AS assigned_to_id, u.fullname AS fullname, orders.status AS status, COUNT(*) AS count, COALESCE(SUM(orders.person_count), 0) AS person_count").
			Group("orders.assigned_to_id, u.fullname, orders.status").
			Scan(&staffOrderRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลสรุปรายเจ้าหน้าที่ไม่สำเร็จ"})
			return
		}

		for _, r := range staffOrderRows {
			entry, ok := staffIndex[r.AssignedToID]
			if !ok {
				entry = &staffStat{
					StaffID:  r.AssignedToID,
					Fullname: r.Fullname,
					ByStatus: map[string]staffStatusStat{},
				}
				staffIndex[r.AssignedToID] = entry
			}
			entry.Total += r.Count
			entry.TotalPersons += r.PersonCount
			entry.ByStatus[r.Status] = staffStatusStat{
				Count:       r.Count,
				PersonCount: r.PersonCount,
			}
		}

		byStaff = make([]staffStat, 0, len(staffIndex))
		for _, u := range staffUsers {
			if entry, ok := staffIndex[u.ID]; ok {
				byStaff = append(byStaff, *entry)
			}
		}
		var extraStaff []staffStat
		for id, entry := range staffIndex {
			if !seenStaff[id] {
				extraStaff = append(extraStaff, *entry)
			}
		}
		sort.Slice(extraStaff, func(i, j int) bool {
			return extraStaff[i].Fullname < extraStaff[j].Fullname
		})
		byStaff = append(byStaff, extraStaff...)
	}

	// My assigned breakdown (especially for STAFF)
	var myAssigned *myAssignedStat
	if role == models.RoleStaff || role == models.RoleHead || role == models.RoleClerk {
		var myRows []statusCount
		if err := newBaseQuery().
			Where("orders.assigned_to_id = ?", userID).
			Select("orders.status AS status, COUNT(*) AS count, COALESCE(SUM(orders.person_count), 0) AS person_count").
			Group("orders.status").
			Scan(&myRows).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลงานที่ได้รับมอบหมายไม่สำเร็จ"})
			return
		}

		stat := &myAssignedStat{
			ByStatus: map[string]staffStatusStat{},
		}
		for _, r := range myRows {
			stat.Total += r.Count
			stat.TotalPersons += r.PersonCount
			stat.ByStatus[r.Status] = staffStatusStat{
				Count:       r.Count,
				PersonCount: r.PersonCount,
			}
		}
		myAssigned = stat
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": summaryData{
			Label:           label,
			From:            from,
			To:              to,
			Total:           totalRow.Total,
			TotalPersons:    totalRow.TotalPersons,
			ByStatus:        byStatus,
			ByStatusPersons: byStatusPersons,
			ByGroup:         byGroup,
			ByCategory:      byCategory,
			ByType:          byType,
			ByTypeStats:     byTypeStats,
			ByStaff:         byStaff,
			MyAssigned:      myAssigned,
		},
	})
}

func parseIntQuery(s string, fallback int) int {
	var n int
	if _, err := fmt.Sscanf(s, "%d", &n); err == nil && n > 0 {
		return n
	}
	return fallback
}

// ── Monthly Fiscal-Year Survey Report ─────────────────────────────────

var officialSurveyOrderTypes = []string{
	"บรรจุแต่งตั้ง",
	"บรรจุกลับเข้ารับราชการ",
	"แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู",
	"เลื่อนเงินเดือน",
	"ปรับอัตราเงินเดือน",
	"เปลี่ยนตำแหน่ง",
	"ย้ายและแต่งตั้ง",
	"การโอน",
	"วิทยฐานะ",
	"ตัดโอนตำแหน่งและอัตราเงินเดือน",
	"ปรับปรุงการกำหนดตำแหน่ง",
	"ออกจากราชการ",
	"อื่นๆ",
}

var officialSurveyRequestTypes = []string{
	"คำขอโอน",
	"คำขอบรรจุกลับเข้ารับราชการ",
	"คำขอแก้ไขวัน เดือน ปี เกิด",
	"คำขอหารือ",
	"อื่นๆ",
}

func currentThaiFiscalYearBE(now time.Time) int {
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	local := now.In(bkk)
	if local.Month() >= time.October {
		return local.Year() + 544
	}
	return local.Year() + 543
}

func normalizeSurveyOrderType(raw string) string {
	t := strings.TrimSpace(raw)
	switch t {
	case "บรรจุและแต่งตั้ง", "APPOINTMENT":
		return "บรรจุแต่งตั้ง"
	case "ย้ายและโอน":
		return "ย้ายและแต่งตั้ง"
	case "WITTHAYATANA":
		return "วิทยฐานะ"
	case "", "อื่น ๆ", "อื่นๆ":
		return "อื่นๆ"
	}
	for _, col := range officialSurveyOrderTypes {
		if t == col {
			return col
		}
	}
	return "อื่นๆ"
}

func normalizeSurveyRequestType(raw string) string {
	t := strings.TrimSpace(raw)
	if t == "" {
		return "อื่นๆ"
	}
	for _, col := range officialSurveyRequestTypes {
		if col != "อื่นๆ" && (t == col || strings.HasPrefix(t, col)) {
			return col
		}
	}
	return "อื่นๆ"
}

type surveyCell struct {
	Count       int64 `json:"count"`
	PersonCount int64 `json:"personCount"`
}

type surveyGroupOption struct {
	ID        string `json:"id"`
	GroupName string `json:"groupName"`
}

type monthlySurveyRow struct {
	Month          int                   `json:"month"`
	MonthName      string                `json:"monthName"`
	YearBE         int                   `json:"yearBE"`
	OrderTypes     map[string]surveyCell `json:"orderTypes"`
	Requests       surveyCell            `json:"requests"`
	MeetingMinutes surveyCell            `json:"meetingMinutes"`
	TotalOrders    int64                 `json:"totalOrders"`
	TotalPersons   int64                 `json:"totalPersons"`
}

type staffMonthlySurveySummary struct {
	StaffID        string                `json:"staffId"`
	Fullname       string                `json:"fullname"`
	OrderTypes     map[string]surveyCell `json:"orderTypes"`
	Requests       surveyCell            `json:"requests"`
	MeetingMinutes surveyCell            `json:"meetingMinutes"`
	TotalOrders    int64                 `json:"totalOrders"`
	TotalPersons   int64                 `json:"totalPersons"`
}

type agencyOrderSurveyRow struct {
	AgencyID        string                `json:"agencyId"`
	ShortName       string                `json:"shortName"`
	UnitName        string                `json:"unitName"`
	GroupName       string                `json:"groupName"`
	ResponsibleName string                `json:"responsibleName"`
	OrderTypes      map[string]surveyCell `json:"orderTypes"`
	TotalOrders     int64                 `json:"totalOrders"`
	TotalPersons    int64                 `json:"totalPersons"`
}

type monthlyRequestSurveyRow struct {
	Month         int                   `json:"month"`
	MonthName     string                `json:"monthName"`
	YearBE        int                   `json:"yearBE"`
	RequestTypes  map[string]surveyCell `json:"requestTypes"`
	TotalRequests int64                 `json:"totalRequests"`
	TotalPersons  int64                 `json:"totalPersons"`
}

type agencyRequestSurveyRow struct {
	AgencyID        string                `json:"agencyId"`
	ShortName       string                `json:"shortName"`
	UnitName        string                `json:"unitName"`
	GroupName       string                `json:"groupName"`
	ResponsibleName string                `json:"responsibleName"`
	RequestTypes    map[string]surveyCell `json:"requestTypes"`
	TotalRequests   int64                 `json:"totalRequests"`
	TotalPersons    int64                 `json:"totalPersons"`
}

type monthlySurveyResponse struct {
	FiscalYear            int                         `json:"fiscalYear"`
	GroupName             string                      `json:"groupName"`
	ResponsibleName       string                      `json:"responsibleName"`
	OrderTypeColumns      []string                    `json:"orderTypeColumns"`
	RequestTypeColumns    []string                    `json:"requestTypeColumns"`
	Groups                []surveyGroupOption         `json:"groups,omitempty"`
	Months                []monthlySurveyRow          `json:"months"`
	Totals                monthlySurveyRow            `json:"totals"`
	StaffSummaries        []staffMonthlySurveySummary `json:"staffSummaries"`
	OrderByAgency         []agencyOrderSurveyRow      `json:"orderByAgency"`
	OrderByAgencyTotals   agencyOrderSurveyRow        `json:"orderByAgencyTotals"`
	RequestMonths         []monthlyRequestSurveyRow   `json:"requestMonths"`
	RequestTotals         monthlyRequestSurveyRow     `json:"requestTotals"`
	RequestByAgency       []agencyRequestSurveyRow    `json:"requestByAgency"`
	RequestByAgencyTotals agencyRequestSurveyRow      `json:"requestByAgencyTotals"`
}

func newEmptySurveyOrderTypesMap() map[string]surveyCell {
	m := make(map[string]surveyCell, len(officialSurveyOrderTypes))
	for _, col := range officialSurveyOrderTypes {
		m[col] = surveyCell{}
	}
	return m
}

func newEmptySurveyRequestTypesMap() map[string]surveyCell {
	m := make(map[string]surveyCell, len(officialSurveyRequestTypes))
	for _, col := range officialSurveyRequestTypes {
		m[col] = surveyCell{}
	}
	return m
}

func addSurveyCell(m map[string]surveyCell, key string, persons int64) {
	c := m[key]
	c.Count++
	c.PersonCount += persons
	m[key] = c
}

// GET /api/reports/monthly-survey?year=2570&category=ALL&staffId=...
func MonthlySurveyReport(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	if role != models.RoleAdmin && role != models.RoleDirector && role != models.RoleHead && role != models.RoleStaff {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ดูรายงาน"})
		return
	}

	fiscalYearBE := parseIntQuery(c.Query("year"), currentThaiFiscalYearBE(time.Now()))
	yearCE := fiscalYearBE - 543
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	from := time.Date(yearCE-1, time.October, 1, 0, 0, 0, 0, bkk)
	to := time.Date(yearCE, time.October, 1, 0, 0, 0, 0, bkk)

	categoryFilter := strings.ToUpper(strings.TrimSpace(c.DefaultQuery("category", "ALL")))
	requestedStaffID := strings.TrimSpace(c.Query("staffId"))
	requestedGroupID := strings.TrimSpace(c.Query("groupId"))

	var currentUser models.User
	if err := db.DB.Preload("Group").Where("id = ? AND deleted_at IS NULL", userID).First(&currentUser).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่พบข้อมูลผู้ใช้งาน"})
		return
	}

	groupName := "ทั้งหมด"
	if currentUser.Group != nil && currentUser.Group.GroupName != "" {
		groupName = currentUser.Group.GroupName
	}
	responsibleName := currentUser.Fullname

	// Build scoped base query (always exclude soft-deleted)
	baseQuery := func() *gorm.DB {
		q := db.DB.Model(&models.Order{}).
			Joins("LEFT JOIN agencies ON agencies.id = orders.unit_id AND agencies.deleted_at IS NULL").
			Where("orders.deleted_at IS NULL").
			Where("orders.created_at >= ? AND orders.created_at < ?", from, to)

		switch categoryFilter {
		case "ORDER", "REQUEST", "MEETING_MINUTES", "OTHER":
			q = q.Where("orders.document_category = ?", categoryFilter)
		}

		switch role {
		case models.RoleStaff:
			return q.Where("orders.assigned_to_id = ?", userID)
		case models.RoleHead:
			if groupID == nil {
				return q.Where("1 = 0")
			}
			return q.Where("agencies.group_id = ?", *groupID)
		default: // ADMIN, DIRECTOR
			if requestedGroupID != "" {
				return q.Where("agencies.group_id = ?", requestedGroupID)
			}
			return q
		}
	}

	// For ADMIN / DIRECTOR: load group options
	var groupOptions []surveyGroupOption
	if role == models.RoleAdmin || role == models.RoleDirector {
		var allGroups []models.Group
		if err := db.DB.Where("deleted_at IS NULL").Order("group_name ASC").Find(&allGroups).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลกลุ่มงานไม่สำเร็จ"})
			return
		}
		groupOptions = make([]surveyGroupOption, 0, len(allGroups))
		for _, g := range allGroups {
			groupOptions = append(groupOptions, surveyGroupOption{ID: g.ID, GroupName: g.GroupName})
			if requestedGroupID != "" && g.ID == requestedGroupID {
				groupName = g.GroupName
			}
		}
	}

	// For HEAD / ADMIN / DIRECTOR: load staff list in scope for StaffSummaries & validate requestedStaffID
	var staffSummaries []staffMonthlySurveySummary
	staffIndex := make(map[string]*staffMonthlySurveySummary)
	validStaffFilter := ""

	if role == models.RoleHead || role == models.RoleAdmin || role == models.RoleDirector {
		var staffUsers []models.User
		staffQ := db.DB.Where("deleted_at IS NULL AND is_active = true AND role IN ?", []models.Role{models.RoleStaff, models.RoleHead, models.RoleClerk})
		if role == models.RoleHead {
			if groupID != nil {
				staffQ = staffQ.Where("group_id = ?", *groupID)
			} else {
				staffQ = staffQ.Where("1 = 0")
			}
		} else if requestedGroupID != "" {
			staffQ = staffQ.Where("group_id = ?", requestedGroupID)
		}
		if err := staffQ.Order("fullname ASC").Find(&staffUsers).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงรายชื่อเจ้าหน้าที่ไม่สำเร็จ"})
			return
		}

		staffSummaries = make([]staffMonthlySurveySummary, 0, len(staffUsers))
		for _, u := range staffUsers {
			if requestedStaffID != "" && u.ID == requestedStaffID {
				validStaffFilter = u.ID
				responsibleName = u.Fullname
			}
			staffSummaries = append(staffSummaries, staffMonthlySurveySummary{
				StaffID:    u.ID,
				Fullname:   u.Fullname,
				OrderTypes: newEmptySurveyOrderTypesMap(),
			})
		}
		for i := range staffSummaries {
			staffIndex[staffSummaries[i].StaffID] = &staffSummaries[i]
		}
		if validStaffFilter == "" {
			if role == models.RoleHead {
				responsibleName = fmt.Sprintf("รวมทั้ง%s", groupName)
			} else if requestedGroupID != "" {
				responsibleName = fmt.Sprintf("รวมทั้ง%s", groupName)
			} else {
				responsibleName = "รวมทุกกลุ่มงาน"
			}
		}
	}

	// Load staff_agencies mappings to know responsible staff per agency
	var allStaffAgencies []models.StaffAgency
	if err := db.DB.Preload("User").Where("deleted_at IS NULL").Find(&allStaffAgencies).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลพื้นที่รับผิดชอบไม่สำเร็จ"})
		return
	}
	agencyStaffNames := make(map[string][]string)
	staffAgencyIDs := make(map[string]bool)
	targetStaffForAgencies := ""
	if role == models.RoleStaff {
		targetStaffForAgencies = userID
	} else if validStaffFilter != "" {
		targetStaffForAgencies = validStaffFilter
	}
	for _, sa := range allStaffAgencies {
		if sa.User != nil && sa.User.DeletedAt.Time.IsZero() && sa.User.Fullname != "" {
			agencyStaffNames[sa.AgencyID] = append(agencyStaffNames[sa.AgencyID], sa.User.Fullname)
		}
		if targetStaffForAgencies != "" && sa.UserID == targetStaffForAgencies {
			staffAgencyIDs[sa.AgencyID] = true
		}
	}

	// Load responsible agencies in scope
	var scopeAgencies []models.Agency
	agencyQ := db.DB.Preload("Group").Where("deleted_at IS NULL")
	if targetStaffForAgencies != "" {
		if len(staffAgencyIDs) > 0 {
			ids := make([]string, 0, len(staffAgencyIDs))
			for id := range staffAgencyIDs {
				ids = append(ids, id)
			}
			agencyQ = agencyQ.Where("id IN ?", ids)
		} else {
			agencyQ = agencyQ.Where("1 = 0")
		}
		if role == models.RoleHead && groupID != nil {
			agencyQ = agencyQ.Where("group_id = ?", *groupID)
		}
	} else if role == models.RoleHead {
		if groupID != nil {
			agencyQ = agencyQ.Where("group_id = ?", *groupID)
		} else {
			agencyQ = agencyQ.Where("1 = 0")
		}
	} else if requestedGroupID != "" {
		agencyQ = agencyQ.Where("group_id = ?", requestedGroupID)
	}
	if err := agencyQ.Order("short_name ASC, unit_name ASC").Find(&scopeAgencies).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลหน่วยงานไม่สำเร็จ"})
		return
	}

	orderByAgency := make([]agencyOrderSurveyRow, 0, len(scopeAgencies))
	requestByAgency := make([]agencyRequestSurveyRow, 0, len(scopeAgencies))
	orderAgencyIdx := make(map[string]int, len(scopeAgencies))
	requestAgencyIdx := make(map[string]int, len(scopeAgencies))

	addAgencyEntry := func(agencyID, shortName, unitName, gName string) {
		if _, exists := orderAgencyIdx[agencyID]; exists {
			return
		}
		respNames := strings.Join(agencyStaffNames[agencyID], ", ")
		if respNames == "" {
			respNames = "—"
		}
		if gName == "" {
			gName = "—"
		}
		orderAgencyIdx[agencyID] = len(orderByAgency)
		orderByAgency = append(orderByAgency, agencyOrderSurveyRow{
			AgencyID:        agencyID,
			ShortName:       shortName,
			UnitName:        unitName,
			GroupName:       gName,
			ResponsibleName: respNames,
			OrderTypes:      newEmptySurveyOrderTypesMap(),
		})
		requestAgencyIdx[agencyID] = len(requestByAgency)
		requestByAgency = append(requestByAgency, agencyRequestSurveyRow{
			AgencyID:        agencyID,
			ShortName:       shortName,
			UnitName:        unitName,
			GroupName:       gName,
			ResponsibleName: respNames,
			RequestTypes:    newEmptySurveyRequestTypesMap(),
		})
	}

	for _, ag := range scopeAgencies {
		gName := ""
		if ag.Group != nil {
			gName = ag.Group.GroupName
		}
		addAgencyEntry(ag.ID, ag.ShortName, ag.UnitName, gName)
	}

	type orderSurveyRow struct {
		UnitID           string                  `gorm:"column:unit_id"`
		UnitShortName    string                  `gorm:"column:unit_short_name"`
		UnitName         string                  `gorm:"column:unit_name"`
		DocumentCategory models.DocumentCategory `gorm:"column:document_category"`
		OrderType        string                  `gorm:"column:order_type"`
		PersonCount      int64                   `gorm:"column:person_count"`
		AssignedToID     *string                 `gorm:"column:assigned_to_id"`
		CreatedAt        time.Time               `gorm:"column:created_at"`
	}

	var rows []orderSurveyRow
	if err := baseQuery().
		Select("orders.unit_id, COALESCE(agencies.short_name, '') AS unit_short_name, COALESCE(agencies.unit_name, '') AS unit_name, orders.document_category, orders.order_type, orders.person_count, orders.assigned_to_id, orders.created_at").
		Find(&rows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลรายงานไม่สำเร็จ"})
		return
	}

	thaiMonths := []string{"", "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
		"พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
		"กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"}

	fiscalMonths := make([]monthlySurveyRow, 12)
	requestMonths := make([]monthlyRequestSurveyRow, 12)
	monthSlot := make(map[int]int, 12)
	for i := 0; i < 12; i++ {
		mTime := from.AddDate(0, i, 0)
		mNum := int(mTime.Month())
		mYearBE := mTime.Year() + 543
		monthSlot[mNum] = i
		fiscalMonths[i] = monthlySurveyRow{
			Month:      mNum,
			MonthName:  thaiMonths[mNum],
			YearBE:     mYearBE,
			OrderTypes: newEmptySurveyOrderTypesMap(),
		}
		requestMonths[i] = monthlyRequestSurveyRow{
			Month:        mNum,
			MonthName:    thaiMonths[mNum],
			YearBE:       mYearBE,
			RequestTypes: newEmptySurveyRequestTypesMap(),
		}
	}

	totals := monthlySurveyRow{
		MonthName:  "รวม",
		YearBE:     fiscalYearBE,
		OrderTypes: newEmptySurveyOrderTypesMap(),
	}
	requestTotals := monthlyRequestSurveyRow{
		MonthName:    "รวม",
		YearBE:       fiscalYearBE,
		RequestTypes: newEmptySurveyRequestTypesMap(),
	}
	orderByAgencyTotals := agencyOrderSurveyRow{
		ShortName:  "รวมทั้งหมด",
		OrderTypes: newEmptySurveyOrderTypesMap(),
	}
	requestByAgencyTotals := agencyRequestSurveyRow{
		ShortName:    "รวมทั้งหมด",
		RequestTypes: newEmptySurveyRequestTypesMap(),
	}

	for _, r := range rows {
		persons := r.PersonCount
		if persons < 0 {
			persons = 0
		}

		// Update StaffSummaries across all rows in group/scope regardless of staffId filter
		if r.AssignedToID != nil {
			if st, ok := staffIndex[*r.AssignedToID]; ok {
				switch r.DocumentCategory {
				case models.DocCategoryRequest:
					st.Requests.Count++
					st.Requests.PersonCount += persons
				case models.DocCategoryMeetingMinutes:
					st.MeetingMinutes.Count++
					st.MeetingMinutes.PersonCount += persons
				default:
					col := normalizeSurveyOrderType(r.OrderType)
					addSurveyCell(st.OrderTypes, col, persons)
				}
				st.TotalOrders++
				st.TotalPersons += persons
			}
		}

		// Apply individual staffId filter to the monthly & agency tables if requested
		if validStaffFilter != "" {
			if r.AssignedToID == nil || *r.AssignedToID != validStaffFilter {
				continue
			}
		}

		// Ensure order's agency exists in agency tables (handles orders assigned directly without staff_agencies entry)
		if r.UnitID != "" {
			addAgencyEntry(r.UnitID, r.UnitShortName, r.UnitName, "")
		}

		localCreated := r.CreatedAt.In(bkk)
		slot, hasSlot := monthSlot[int(localCreated.Month())]

		switch r.DocumentCategory {
		case models.DocCategoryRequest:
			reqCol := normalizeSurveyRequestType(r.OrderType)
			if hasSlot {
				mRow := &fiscalMonths[slot]
				mRow.Requests.Count++
				mRow.Requests.PersonCount += persons
				totals.Requests.Count++
				totals.Requests.PersonCount += persons

				rRow := &requestMonths[slot]
				addSurveyCell(rRow.RequestTypes, reqCol, persons)
				addSurveyCell(requestTotals.RequestTypes, reqCol, persons)
				rRow.TotalRequests++
				rRow.TotalPersons += persons
				requestTotals.TotalRequests++
				requestTotals.TotalPersons += persons
			}
			if idx, ok := requestAgencyIdx[r.UnitID]; ok {
				agRow := &requestByAgency[idx]
				addSurveyCell(agRow.RequestTypes, reqCol, persons)
				addSurveyCell(requestByAgencyTotals.RequestTypes, reqCol, persons)
				agRow.TotalRequests++
				agRow.TotalPersons += persons
				requestByAgencyTotals.TotalRequests++
				requestByAgencyTotals.TotalPersons += persons
			}
		case models.DocCategoryMeetingMinutes:
			if hasSlot {
				mRow := &fiscalMonths[slot]
				mRow.MeetingMinutes.Count++
				mRow.MeetingMinutes.PersonCount += persons
				totals.MeetingMinutes.Count++
				totals.MeetingMinutes.PersonCount += persons
			}
		default:
			col := normalizeSurveyOrderType(r.OrderType)
			if hasSlot {
				mRow := &fiscalMonths[slot]
				addSurveyCell(mRow.OrderTypes, col, persons)
				addSurveyCell(totals.OrderTypes, col, persons)
			}
			if idx, ok := orderAgencyIdx[r.UnitID]; ok {
				agRow := &orderByAgency[idx]
				addSurveyCell(agRow.OrderTypes, col, persons)
				addSurveyCell(orderByAgencyTotals.OrderTypes, col, persons)
				agRow.TotalOrders++
				agRow.TotalPersons += persons
				orderByAgencyTotals.TotalOrders++
				orderByAgencyTotals.TotalPersons += persons
			}
		}

		if hasSlot {
			fiscalMonths[slot].TotalOrders++
			fiscalMonths[slot].TotalPersons += persons
			totals.TotalOrders++
			totals.TotalPersons += persons
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": monthlySurveyResponse{
			FiscalYear:            fiscalYearBE,
			GroupName:             groupName,
			ResponsibleName:       responsibleName,
			OrderTypeColumns:      officialSurveyOrderTypes,
			RequestTypeColumns:    officialSurveyRequestTypes,
			Groups:                groupOptions,
			Months:                fiscalMonths,
			Totals:                totals,
			StaffSummaries:        staffSummaries,
			OrderByAgency:         orderByAgency,
			OrderByAgencyTotals:   orderByAgencyTotals,
			RequestMonths:         requestMonths,
			RequestTotals:         requestTotals,
			RequestByAgency:       requestByAgency,
			RequestByAgencyTotals: requestByAgencyTotals,
		},
	})
}

// ── Public Open Data / Data Governance Survey API ─────────────────────

type openDataGovernanceMeta struct {
	Dataset        string `json:"dataset"`
	Publisher      string `json:"publisher"`
	License        string `json:"license"`
	Classification string `json:"classification"`
	PIIContained   bool   `json:"piiContained"`
	SchemaVersion  string `json:"schemaVersion"`
	FiscalYear     int    `json:"fiscalYear"`
	PeriodStart    string `json:"periodStart"`
	PeriodEnd      string `json:"periodEnd"`
	GeneratedAt    string `json:"generatedAt"`
}

type publicAgencyOrderRow struct {
	AffiliationCode   string                `json:"affiliationCode"`
	ShortName         string                `json:"shortName"`
	UnitName          string                `json:"unitName"`
	ParentAffiliation string                `json:"parentAffiliation"`
	OrderTypes        map[string]surveyCell `json:"orderTypes"`
	TotalOrders       int64                 `json:"totalOrders"`
	TotalPersons      int64                 `json:"totalPersons"`
}

type publicAgencyRequestRow struct {
	AffiliationCode   string                `json:"affiliationCode"`
	ShortName         string                `json:"shortName"`
	UnitName          string                `json:"unitName"`
	ParentAffiliation string                `json:"parentAffiliation"`
	RequestTypes      map[string]surveyCell `json:"requestTypes"`
	TotalRequests     int64                 `json:"totalRequests"`
	TotalPersons      int64                 `json:"totalPersons"`
}

type publicMonthlySurveyResponse struct {
	Metadata              openDataGovernanceMeta    `json:"metadata"`
	OrderTypeColumns      []string                  `json:"orderTypeColumns"`
	RequestTypeColumns    []string                  `json:"requestTypeColumns"`
	OrderMonths           []monthlySurveyRow        `json:"orderMonths"`
	OrderTotals           monthlySurveyRow          `json:"orderTotals"`
	OrderByAgency         []publicAgencyOrderRow    `json:"orderByAgency"`
	OrderByAgencyTotals   publicAgencyOrderRow      `json:"orderByAgencyTotals"`
	RequestMonths         []monthlyRequestSurveyRow `json:"requestMonths"`
	RequestTotals         monthlyRequestSurveyRow   `json:"requestTotals"`
	RequestByAgency       []publicAgencyRequestRow  `json:"requestByAgency"`
	RequestByAgencyTotals publicAgencyRequestRow    `json:"requestByAgencyTotals"`
}

// PublicMonthlySurveyReport godoc
// @Summary Public Open Data Monthly & Agency Survey Report
// @Description Anonymized aggregate fiscal-year survey of orders and requests by month and agency (Zero PII) for Open Data / Data Governance
// @Tags Public Open Data
// @Produce json
// @Param year query int false "Thai fiscal year (BE, e.g. 2570)"
// @Param category query string false "Document category filter: ALL, ORDER, REQUEST, MEETING_MINUTES, OTHER"
// @Param affiliation query string false "Parent affiliation filter (e.g. OBEC, OVEC, DOLE)"
// @Param format query string false "Response format: json (default) or csv"
// @Success 200 {object} map[string]interface{}
// @Router /public/reports/monthly-survey [get]
func PublicMonthlySurveyReport(c *gin.Context) {
	fiscalYearBE := parseIntQuery(c.Query("year"), currentThaiFiscalYearBE(time.Now()))
	yearCE := fiscalYearBE - 543
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	from := time.Date(yearCE-1, time.October, 1, 0, 0, 0, 0, bkk)
	to := time.Date(yearCE, time.October, 1, 0, 0, 0, 0, bkk)

	categoryFilter := strings.ToUpper(strings.TrimSpace(c.DefaultQuery("category", "ALL")))
	affiliationFilter := strings.ToUpper(strings.TrimSpace(c.Query("affiliation")))
	format := strings.ToLower(strings.TrimSpace(c.DefaultQuery("format", "json")))

	var agencies []models.Agency
	agQ := db.DB.Where("deleted_at IS NULL")
	if affiliationFilter != "" {
		agQ = agQ.Where("UPPER(parent_affiliation) = ?", affiliationFilter)
	}
	if err := agQ.Order("short_name ASC, unit_name ASC").Find(&agencies).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงข้อมูลหน่วยงานได้"})
		return
	}

	orderByAgency := make([]publicAgencyOrderRow, 0, len(agencies))
	requestByAgency := make([]publicAgencyRequestRow, 0, len(agencies))
	agencyIdx := make(map[string]int, len(agencies))

	ensureAgency := func(id, affCode, shortName, unitName, parentAff string) int {
		if idx, ok := agencyIdx[id]; ok {
			return idx
		}
		idx := len(orderByAgency)
		agencyIdx[id] = idx
		orderByAgency = append(orderByAgency, publicAgencyOrderRow{
			AffiliationCode:   affCode,
			ShortName:         shortName,
			UnitName:          unitName,
			ParentAffiliation: parentAff,
			OrderTypes:        newEmptySurveyOrderTypesMap(),
		})
		requestByAgency = append(requestByAgency, publicAgencyRequestRow{
			AffiliationCode:   affCode,
			ShortName:         shortName,
			UnitName:          unitName,
			ParentAffiliation: parentAff,
			RequestTypes:      newEmptySurveyRequestTypesMap(),
		})
		return idx
	}

	for _, ag := range agencies {
		ensureAgency(ag.ID, ag.AffiliationCode, ag.ShortName, ag.UnitName, ag.ParentAffiliation)
	}

	type publicOrderRow struct {
		UnitID            string                  `gorm:"column:unit_id"`
		AffiliationCode   string                  `gorm:"column:affiliation_code"`
		ShortName         string                  `gorm:"column:short_name"`
		UnitName          string                  `gorm:"column:unit_name"`
		ParentAffiliation string                  `gorm:"column:parent_affiliation"`
		DocumentCategory  models.DocumentCategory `gorm:"column:document_category"`
		OrderType         string                  `gorm:"column:order_type"`
		PersonCount       int64                   `gorm:"column:person_count"`
		CreatedAt         time.Time               `gorm:"column:created_at"`
	}

	orderQ := db.DB.Model(&models.Order{}).
		Joins("LEFT JOIN agencies ON agencies.id = orders.unit_id AND agencies.deleted_at IS NULL").
		Where("orders.deleted_at IS NULL").
		Where("orders.created_at >= ? AND orders.created_at < ?", from, to)

	switch categoryFilter {
	case "ORDER", "REQUEST", "MEETING_MINUTES", "OTHER":
		orderQ = orderQ.Where("orders.document_category = ?", categoryFilter)
	}
	if affiliationFilter != "" {
		orderQ = orderQ.Where("UPPER(COALESCE(agencies.parent_affiliation, orders.affiliation)) = ?", affiliationFilter)
	}

	var rows []publicOrderRow
	if err := orderQ.Select("orders.unit_id, COALESCE(agencies.affiliation_code, '') AS affiliation_code, COALESCE(agencies.short_name, '') AS short_name, COALESCE(agencies.unit_name, '') AS unit_name, COALESCE(agencies.parent_affiliation, orders.affiliation, '') AS parent_affiliation, orders.document_category, orders.order_type, orders.person_count, orders.created_at").
		Find(&rows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถดึงข้อมูลรายงาน Open Data ได้"})
		return
	}

	thaiMonths := []string{"", "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
		"พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
		"กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"}

	orderMonths := make([]monthlySurveyRow, 12)
	requestMonths := make([]monthlyRequestSurveyRow, 12)
	monthSlot := make(map[int]int, 12)
	for i := 0; i < 12; i++ {
		mTime := from.AddDate(0, i, 0)
		mNum := int(mTime.Month())
		mYearBE := mTime.Year() + 543
		monthSlot[mNum] = i
		orderMonths[i] = monthlySurveyRow{
			Month:      mNum,
			MonthName:  thaiMonths[mNum],
			YearBE:     mYearBE,
			OrderTypes: newEmptySurveyOrderTypesMap(),
		}
		requestMonths[i] = monthlyRequestSurveyRow{
			Month:        mNum,
			MonthName:    thaiMonths[mNum],
			YearBE:       mYearBE,
			RequestTypes: newEmptySurveyRequestTypesMap(),
		}
	}

	orderTotals := monthlySurveyRow{
		MonthName:  "รวม",
		YearBE:     fiscalYearBE,
		OrderTypes: newEmptySurveyOrderTypesMap(),
	}
	requestTotals := monthlyRequestSurveyRow{
		MonthName:    "รวม",
		YearBE:       fiscalYearBE,
		RequestTypes: newEmptySurveyRequestTypesMap(),
	}
	orderByAgencyTotals := publicAgencyOrderRow{
		ShortName:  "รวมทั้งหมด",
		OrderTypes: newEmptySurveyOrderTypesMap(),
	}
	requestByAgencyTotals := publicAgencyRequestRow{
		ShortName:    "รวมทั้งหมด",
		RequestTypes: newEmptySurveyRequestTypesMap(),
	}

	for _, r := range rows {
		persons := r.PersonCount
		if persons < 0 {
			persons = 0
		}
		agIdx := -1
		if r.UnitID != "" {
			agIdx = ensureAgency(r.UnitID, r.AffiliationCode, r.ShortName, r.UnitName, r.ParentAffiliation)
		}

		localCreated := r.CreatedAt.In(bkk)
		slot, hasSlot := monthSlot[int(localCreated.Month())]

		switch r.DocumentCategory {
		case models.DocCategoryRequest:
			reqCol := normalizeSurveyRequestType(r.OrderType)
			if hasSlot {
				mRow := &orderMonths[slot]
				mRow.Requests.Count++
				mRow.Requests.PersonCount += persons
				orderTotals.Requests.Count++
				orderTotals.Requests.PersonCount += persons

				rRow := &requestMonths[slot]
				addSurveyCell(rRow.RequestTypes, reqCol, persons)
				addSurveyCell(requestTotals.RequestTypes, reqCol, persons)
				rRow.TotalRequests++
				rRow.TotalPersons += persons
				requestTotals.TotalRequests++
				requestTotals.TotalPersons += persons
			}
			if agIdx >= 0 {
				agReq := &requestByAgency[agIdx]
				addSurveyCell(agReq.RequestTypes, reqCol, persons)
				addSurveyCell(requestByAgencyTotals.RequestTypes, reqCol, persons)
				agReq.TotalRequests++
				agReq.TotalPersons += persons
				requestByAgencyTotals.TotalRequests++
				requestByAgencyTotals.TotalPersons += persons
			}
		case models.DocCategoryMeetingMinutes:
			if hasSlot {
				mRow := &orderMonths[slot]
				mRow.MeetingMinutes.Count++
				mRow.MeetingMinutes.PersonCount += persons
				orderTotals.MeetingMinutes.Count++
				orderTotals.MeetingMinutes.PersonCount += persons
			}
		default:
			col := normalizeSurveyOrderType(r.OrderType)
			if hasSlot {
				mRow := &orderMonths[slot]
				addSurveyCell(mRow.OrderTypes, col, persons)
				addSurveyCell(orderTotals.OrderTypes, col, persons)
			}
			if agIdx >= 0 {
				agOrd := &orderByAgency[agIdx]
				addSurveyCell(agOrd.OrderTypes, col, persons)
				addSurveyCell(orderByAgencyTotals.OrderTypes, col, persons)
				agOrd.TotalOrders++
				agOrd.TotalPersons += persons
				orderByAgencyTotals.TotalOrders++
				orderByAgencyTotals.TotalPersons += persons
			}
		}

		if hasSlot {
			orderMonths[slot].TotalOrders++
			orderMonths[slot].TotalPersons += persons
			orderTotals.TotalOrders++
			orderTotals.TotalPersons += persons
		}
	}

	c.Header("Cache-Control", "public, max-age=300")

	if format == "csv" {
		var buf bytes.Buffer
		buf.Write([]byte{0xEF, 0xBB, 0xBF}) // UTF-8 BOM for Excel compatibility
		w := csv.NewWriter(&buf)
		_ = w.Write([]string{
			"fiscal_year", "dataset_type", "month", "month_name", "year_be",
			"category", "item_type", "item_count", "person_count",
		})
		fyStr := fmt.Sprintf("%d", fiscalYearBE)
		for _, m := range orderMonths {
			mStr := fmt.Sprintf("%d", m.Month)
			yStr := fmt.Sprintf("%d", m.YearBE)
			for _, col := range officialSurveyOrderTypes {
				cell := m.OrderTypes[col]
				_ = w.Write([]string{
					fyStr, "order_monthly", mStr, m.MonthName, yStr,
					"ORDER", col, fmt.Sprintf("%d", cell.Count), fmt.Sprintf("%d", cell.PersonCount),
				})
			}
		}
		for _, m := range requestMonths {
			mStr := fmt.Sprintf("%d", m.Month)
			yStr := fmt.Sprintf("%d", m.YearBE)
			for _, col := range officialSurveyRequestTypes {
				cell := m.RequestTypes[col]
				_ = w.Write([]string{
					fyStr, "request_monthly", mStr, m.MonthName, yStr,
					"REQUEST", col, fmt.Sprintf("%d", cell.Count), fmt.Sprintf("%d", cell.PersonCount),
				})
			}
		}
		w.Flush()
		if err := w.Error(); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "สร้างไฟล์ CSV ไม่สำเร็จ"})
			return
		}
		c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="ocmd-open-data-fy-%d.csv"`, fiscalYearBE))
		c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": publicMonthlySurveyResponse{
			Metadata: openDataGovernanceMeta{
				Dataset:        "ocmd-monthly-agency-survey",
				Publisher:      "สำนักงาน ก.ค.ศ. (OTEPC)",
				License:        "Open Government Data (Thailand)",
				Classification: "PUBLIC_AGGREGATE",
				PIIContained:   false,
				SchemaVersion:  "1.0.0",
				FiscalYear:     fiscalYearBE,
				PeriodStart:    from.Format("2006-01-02"),
				PeriodEnd:      to.AddDate(0, 0, -1).Format("2006-01-02"),
				GeneratedAt:    time.Now().In(bkk).Format(time.RFC3339),
			},
			OrderTypeColumns:      officialSurveyOrderTypes,
			RequestTypeColumns:    officialSurveyRequestTypes,
			OrderMonths:           orderMonths,
			OrderTotals:           orderTotals,
			OrderByAgency:         orderByAgency,
			OrderByAgencyTotals:   orderByAgencyTotals,
			RequestMonths:         requestMonths,
			RequestTotals:         requestTotals,
			RequestByAgency:       requestByAgency,
			RequestByAgencyTotals: requestByAgencyTotals,
		},
	})
}
