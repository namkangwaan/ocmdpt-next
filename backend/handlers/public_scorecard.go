package handlers

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

type scoreCardStatusItem struct {
	Status string `json:"status" example:"AUDITING"`                // รหัสสถานะคำสั่ง
	Label  string `json:"label" example:"อยู่ระหว่างตรวจสอบข้อมูล"` // ชื่อสถานะภาษาไทย
	Count  int64  `json:"count" example:"45"`                      // จำนวนคำสั่งในสถานะนี้
}

type scoreCardMonthItem struct {
	Month     string `json:"month" example:"2026-12"` // เดือน (รูปแบบ YYYY-MM)
	Total     int64  `json:"total" example:"120"`     // จำนวนคำสั่งทั้งหมดในเดือน
	Completed int64  `json:"completed" example:"85"`  // จำนวนคำสั่งที่เสนอ อ.ก.ค.ศ. แล้ว
}

type governanceMetric struct {
	Key     string  `json:"key" example:"completion_rate"`                 // รหัสตัวชี้วัด
	Label   string  `json:"label" example:"อัตราการดำเนินการแล้วเสร็จ"`    // ชื่อตัวชี้วัดภาษาไทย
	Value   float64 `json:"value" example:"78.5"`                          // ค่าตัวชี้วัด
	Unit    string  `json:"unit" example:"%"`                              // หน่วยวัด
	Insight string  `json:"insight" example:"แนวโน้มดีขึ้นกว่าช่วงก่อน"`   // คำอธิบายสรุปผล
}

type scoreCardOverview struct {
	TotalOrders      int64   `json:"totalOrders" example:"834"`      // จำนวนคำสั่งทั้งหมดในระบบ
	CompletedOrders  int64   `json:"completedOrders" example:"420"`  // จำนวนคำสั่งที่เสนอ อ.ก.ค.ศ. แล้ว
	InProgressOrders int64   `json:"inProgressOrders" example:"350"` // จำนวนคำสั่งที่อยู่ระหว่างดำเนินการ
	WaitingApproval  int64   `json:"waitingApproval" example:"64"`   // จำนวนคำสั่งที่รอความเห็นชอบ
	CompletionRate   float64 `json:"completionRate" example:"50.36"` // อัตราการดำเนินการแล้วเสร็จ (ร้อยละ)
}

type scoreCardCompare struct {
	TotalOrders      int64   `json:"totalOrders" example:"120"`      // จำนวนคำสั่งทั้งหมดในช่วงเวลาก่อนหน้า
	CompletedOrders  int64   `json:"completedOrders" example:"85"`   // จำนวนคำสั่งที่เสนอ อ.ก.ค.ศ. แล้วในช่วงเวลาก่อนหน้า
	InProgressOrders int64   `json:"inProgressOrders" example:"30"`  // จำนวนคำสั่งที่อยู่ระหว่างดำเนินการในช่วงเวลาก่อนหน้า
	WaitingApproval  int64   `json:"waitingApproval" example:"5"`    // จำนวนคำสั่งที่รอความเห็นชอบในช่วงเวลาก่อนหน้า
	CompletionRate   float64 `json:"completionRate" example:"70.83"` // อัตราการดำเนินการแล้วเสร็จในช่วงเวลาก่อนหน้า (ร้อยละ)
	From             string  `json:"from" example:"2025-12-01"`      // วันที่เริ่มต้นของช่วงเวลาก่อนหน้า (YYYY-MM-DD)
	To               string  `json:"to" example:"2026-05-31"`        // วันที่สิ้นสุดของช่วงเวลาก่อนหน้า (YYYY-MM-DD)
}

type publicScoreCard struct {
	UpdatedAt string                `json:"updatedAt" example:"2026-12-13T21:50:00+07:00"` // วันเวลาที่ประมวลผลล่าสุด
	Period    string                `json:"period" example:"6 เดือนล่าสุด"`                 // ป้ายชื่อช่วงเวลาที่เลือก
	CompareTo string                `json:"compareTo" example:"ช่วงเวลาก่อนหน้า"`          // ป้ายชื่อช่วงเวลาก่อนหน้าสำหรับเปรียบเทียบ
	Overview  scoreCardOverview     `json:"overview"`                                      // ภาพรวมตัวเลขสำคัญในช่วงเวลาปัจจุบัน
	Compare   scoreCardCompare      `json:"compare"`                                       // ตัวเลขเปรียบเทียบกับช่วงเวลาก่อนหน้า
	ByStatus  []scoreCardStatusItem `json:"byStatus"`                                      // จำนวนคำสั่งแยกตามสถานะ
	Monthly   []scoreCardMonthItem  `json:"monthly"`                                       // แนวโน้มคำสั่งรายเดือน
	Metrics   []governanceMetric    `json:"metrics"`                                       // ตัวชี้วัดธรรมาภิบาลข้อมูล
}

type publicOrderDrillItem struct {
	ID          string `json:"id" example:"01a26b40-..."`                         // รหัสคำสั่ง (UUID)
	OrderCode   string `json:"orderCode" example:"oCMD-C-70-OBEC01-0001"`         // รหัสติดตามคำสั่ง
	Subject     string `json:"subject" example:"ขออนุมัติเลื่อนวิทยฐานะ"`          // ชื่อเรื่องคำสั่ง
	Status      string `json:"status" example:"AUDITING"`                         // รหัสสถานะ
	StatusLabel string `json:"statusLabel" example:"อยู่ระหว่างตรวจสอบข้อมูล"`     // ชื่อสถานะภาษาไทย
	UnitName    string `json:"unitName" example:"สพม.กรุงเทพมหานคร เขต 1"`        // ชื่อหน่วยงาน
	CreatedAt   string `json:"createdAt" example:"2026-12-13"`                    // วันที่สร้างรายการ
	DaysOpen    int    `json:"daysOpen" example:"5"`                              // จำนวนวันที่เปิดเรื่องมาแล้ว
}

func resolvePublicRange(rangeKey string) (monthsBack int, periodLabel string) {
	rangeKey = strings.ToLower(strings.TrimSpace(rangeKey))
	monthsBack = 6
	periodLabel = "6 เดือนล่าสุด"

	if rangeKey == "12m" {
		monthsBack = 12
		periodLabel = "12 เดือนล่าสุด"
	} else if rangeKey == "ytd" {
		now := time.Now()
		monthsBack = int(now.Month())
		if monthsBack <= 0 {
			monthsBack = 1
		}
		periodLabel = "ตั้งแต่ต้นปีถึงปัจจุบัน"
	}

	return monthsBack, periodLabel
}

// PublicScorecard godoc
// @Summary      กระดานชี้วัดประสิทธิภาพสาธารณะ (Public Scorecard)
// @Description  ดึงข้อมูลสรุปภาพรวมการดำเนินงาน แนวโน้มรายเดือน และตัวชี้วัดธรรมาภิบาลเปรียบเทียบกับช่วงเวลาก่อนหน้า (เปิดเผยสาธารณะ ไม่ระบุตัวบุคคล)
// @Tags         รายงานเปิดเผยข้อมูลสาธารณะ (Open Data)
// @Produce      json
// @Param        range  query     string  false  "ช่วงเวลาย้อนหลัง: 6m (6 เดือน), 12m (12 เดือน), ytd (ตั้งแต่ต้นปี)"  Enums(6m,12m,ytd)
// @Success      200    {object}  PublicScorecardResponse  "ข้อมูลกระดานชี้วัดสาธารณะ"
// @Router       /public/scorecard [get]
func PublicScorecard(c *gin.Context) {
	monthsBack, periodLabel := resolvePublicRange(c.DefaultQuery("range", "6m"))
	compareLabel := "ช่วงเวลาก่อนหน้า"

	now := time.Now()
	currentFrom := time.Date(now.Year(), now.Month()-time.Month(monthsBack-1), 1, 0, 0, 0, 0, now.Location())
	previousFrom := currentFrom.AddDate(0, -monthsBack, 0)
	previousTo := currentFrom

	var total int64
	db.DB.Model(&models.Order{}).Count(&total)

	var completed int64
	db.DB.Model(&models.Order{}).Where("status = ?", models.StatusProposed).Count(&completed)

	var waitingApproval int64
	db.DB.Model(&models.Order{}).Where("status = ?", models.StatusWaitingApproval).Count(&waitingApproval)

	var inProgress int64
	db.DB.Model(&models.Order{}).Where("status IN ?", []models.OrderStatus{
		models.StatusReceived,
		models.StatusAuditing,
		models.StatusAuditFinished,
		models.StatusRequestingInfo,
		models.StatusInfoReceived,
		models.StatusWaitingApproval,
	}).Count(&inProgress)

	completionRate := 0.0
	if total > 0 {
		completionRate = (float64(completed) / float64(total)) * 100
	}

	statusOrder := []models.OrderStatus{
		models.StatusReceived,
		models.StatusAuditing,
		models.StatusAuditFinished,
		models.StatusRequestingInfo,
		models.StatusInfoReceived,
		models.StatusWaitingApproval,
		models.StatusProposed,
	}

	byStatus := make([]scoreCardStatusItem, 0, len(statusOrder))
	for _, s := range statusOrder {
		var count int64
		db.DB.Model(&models.Order{}).Where("status = ?", s).Count(&count)
		byStatus = append(byStatus, scoreCardStatusItem{
			Status: string(s),
			Label:  models.StatusLabels[s],
			Count:  count,
		})
	}

	monthly := make([]scoreCardMonthItem, 0, monthsBack)
	for i := monthsBack - 1; i >= 0; i-- {
		from := time.Date(now.Year(), now.Month()-time.Month(i), 1, 0, 0, 0, 0, now.Location())
		to := from.AddDate(0, 1, 0)

		var monthTotal int64
		db.DB.Model(&models.Order{}).Where("created_at >= ? AND created_at < ?", from, to).Count(&monthTotal)

		var monthCompleted int64
		db.DB.Model(&models.Order{}).Where(
			"created_at >= ? AND created_at < ? AND status = ?",
			from, to, models.StatusProposed,
		).Count(&monthCompleted)

		monthly = append(monthly, scoreCardMonthItem{
			Month:     from.Format("Jan 2006"),
			Total:     monthTotal,
			Completed: monthCompleted,
		})
	}

	var assignedCount int64
	db.DB.Model(&models.Order{}).Where("assigned_to_id IS NOT NULL").Count(&assignedCount)
	assignmentCoverage := 0.0
	if total > 0 {
		assignmentCoverage = (float64(assignedCount) / float64(total)) * 100
	}

	var historyCoverageCount int64
	db.DB.Raw(`
		SELECT COUNT(*) FROM orders o
		WHERE EXISTS (
			SELECT 1 FROM status_histories sh WHERE sh.order_id = o.id
		)
	`).Scan(&historyCoverageCount)
	historyCoverage := 0.0
	if total > 0 {
		historyCoverage = (float64(historyCoverageCount) / float64(total)) * 100
	}

	metrics := []governanceMetric{
		{
			Key:     "completion_rate",
			Label:   "อัตราปิดงานสำเร็จ",
			Value:   completionRate,
			Unit:    "%",
			Insight: "สะท้อนผลลัพธ์ปลายทางของการตรวจสอบคำสั่ง",
		},
		{
			Key:     "assignment_coverage",
			Label:   "ความครอบคลุมการมอบหมาย",
			Value:   assignmentCoverage,
			Unit:    "%",
			Insight: "ชี้วัดการกำหนดผู้รับผิดชอบที่ชัดเจน",
		},
		{
			Key:     "audit_trail_coverage",
			Label:   "ความครบถ้วนร่องรอยตรวจสอบ",
			Value:   historyCoverage,
			Unit:    "%",
			Insight: "ตรวจสอบย้อนกลับเส้นทางสถานะคำสั่งได้",
		},
	}

	var prevTotal int64
	db.DB.Model(&models.Order{}).
		Where("created_at >= ? AND created_at < ?", previousFrom, previousTo).
		Count(&prevTotal)

	var prevCompleted int64
	db.DB.Model(&models.Order{}).
		Where("created_at >= ? AND created_at < ? AND status = ?", previousFrom, previousTo, models.StatusProposed).
		Count(&prevCompleted)

	var prevWaiting int64
	db.DB.Model(&models.Order{}).
		Where("created_at >= ? AND created_at < ? AND status = ?", previousFrom, previousTo, models.StatusWaitingApproval).
		Count(&prevWaiting)

	var prevInProgress int64
	db.DB.Model(&models.Order{}).
		Where("created_at >= ? AND created_at < ? AND status IN ?", previousFrom, previousTo, []models.OrderStatus{
			models.StatusReceived,
			models.StatusAuditing,
			models.StatusAuditFinished,
			models.StatusRequestingInfo,
			models.StatusInfoReceived,
			models.StatusWaitingApproval,
		}).
		Count(&prevInProgress)

	prevCompletionRate := 0.0
	if prevTotal > 0 {
		prevCompletionRate = (float64(prevCompleted) / float64(prevTotal)) * 100
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": publicScoreCard{
			UpdatedAt: time.Now().Format(time.RFC3339),
			Period:    periodLabel,
			CompareTo: compareLabel,
			Overview: scoreCardOverview{
				TotalOrders:      total,
				CompletedOrders:  completed,
				InProgressOrders: inProgress,
				WaitingApproval:  waitingApproval,
				CompletionRate:   completionRate,
			},
			Compare: scoreCardCompare{
				TotalOrders:      prevTotal,
				CompletedOrders:  prevCompleted,
				InProgressOrders: prevInProgress,
				WaitingApproval:  prevWaiting,
				CompletionRate:   prevCompletionRate,
				From:             previousFrom.Format("2006-01-02"),
				To:               previousTo.Add(-time.Second).Format("2006-01-02"),
			},
			ByStatus: byStatus,
			Monthly:  monthly,
			Metrics:  metrics,
		},
	})
}

// PublicOrdersDrilldown godoc
// @Summary      รายการคำสั่งเจาะลึกระดับสาธารณะ (Drilldown)
// @Description  ดึงรายการคำสั่งแบบไม่ระบุข้อมูลส่วนบุคคล สำหรับแสดงเจาะลึกตามกลุ่มสถานะและคำค้นหาบนหน้าสาธารณะ
// @Tags         รายงานเปิดเผยข้อมูลสาธารณะ (Open Data)
// @Produce      json
// @Param        range    query     string  false  "ช่วงเวลาย้อนหลัง: 6m, 12m, ytd"  Enums(6m,12m,ytd)
// @Param        segment  query     string  false  "กลุ่มสถานะ: all, completed, in_progress, waiting_approval"  Enums(all,completed,in_progress,waiting_approval)
// @Param        search   query     string  false  "คำค้นหาจากรหัสติดตาม ชื่อเรื่อง หรือหน่วยงาน"
// @Param        limit    query     int     false  "จำนวนรายการสูงสุดที่ต้องการ (1–100, ค่าเริ่มต้น 20)"
// @Success      200      {object}  PublicOrdersDrilldownResponse  "รายการคำสั่งเจาะลึก"
// @Router       /public/orders [get]
func PublicOrdersDrilldown(c *gin.Context) {
	monthsBack, periodLabel := resolvePublicRange(c.DefaultQuery("range", "6m"))
	segment := strings.ToLower(strings.TrimSpace(c.DefaultQuery("segment", "all")))
	search := strings.TrimSpace(c.Query("search"))

	limit := 20
	if raw := strings.TrimSpace(c.Query("limit")); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 && n <= 100 {
			limit = n
		}
	}

	now := time.Now()
	from := time.Date(now.Year(), now.Month()-time.Month(monthsBack-1), 1, 0, 0, 0, 0, now.Location())
	to := time.Date(now.Year(), now.Month()+1, 1, 0, 0, 0, 0, now.Location())

	query := db.DB.Model(&models.Order{}).
		Preload("Unit").
		Where("created_at >= ? AND created_at < ?", from, to)

	switch segment {
	case "completed":
		query = query.Where("status = ?", models.StatusProposed)
	case "in_progress":
		query = query.Where("status IN ?", []models.OrderStatus{
			models.StatusReceived,
			models.StatusAuditing,
			models.StatusAuditFinished,
			models.StatusRequestingInfo,
			models.StatusInfoReceived,
			models.StatusWaitingApproval,
		})
	case "waiting_approval":
		query = query.Where("status = ?", models.StatusWaitingApproval)
	case "high_risk":
		threshold := now.AddDate(0, 0, -30)
		query = query.Where("status IN ? AND created_at < ?", []models.OrderStatus{
			models.StatusAuditing,
			models.StatusAuditFinished,
			models.StatusRequestingInfo,
			models.StatusInfoReceived,
			models.StatusWaitingApproval,
		}, threshold)
	}

	if search != "" {
		like := "%" + search + "%"
		query = query.Where("order_code ILIKE ? OR subject ILIKE ?", like, like)
	}

	var total int64
	if err := query.Session(&gorm.Session{}).Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "นับข้อมูลไม่สำเร็จ"})
		return
	}

	var orders []models.Order
	if err := query.Order("created_at DESC").Limit(limit).Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}

	items := make([]publicOrderDrillItem, 0, len(orders))
	for _, o := range orders {
		items = append(items, publicOrderDrillItem{
			ID:          o.ID,
			OrderCode:   o.OrderCode,
			Subject:     o.Subject,
			Status:      string(o.Status),
			StatusLabel: models.StatusLabels[o.Status],
			UnitName:    o.Unit.UnitName,
			CreatedAt:   o.CreatedAt.Format(time.RFC3339),
			DaysOpen:    int(now.Sub(o.CreatedAt).Hours() / 24),
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    items,
		"total":   total,
		"segment": segment,
		"period":  periodLabel,
	})
}
