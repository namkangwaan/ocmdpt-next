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
	Status string `json:"status"`
	Label  string `json:"label"`
	Count  int64  `json:"count"`
}

type scoreCardMonthItem struct {
	Month     string `json:"month"`
	Total     int64  `json:"total"`
	Completed int64  `json:"completed"`
}

type governanceMetric struct {
	Key     string  `json:"key"`
	Label   string  `json:"label"`
	Value   float64 `json:"value"`
	Unit    string  `json:"unit"`
	Insight string  `json:"insight"`
}

type publicScoreCard struct {
	UpdatedAt string                `json:"updatedAt"`
	Period    string                `json:"period"`
	CompareTo string                `json:"compareTo"`
	Overview  gin.H                 `json:"overview"`
	Compare   gin.H                 `json:"compare"`
	ByStatus  []scoreCardStatusItem `json:"byStatus"`
	Monthly   []scoreCardMonthItem  `json:"monthly"`
	Metrics   []governanceMetric    `json:"metrics"`
}

type publicOrderDrillItem struct {
	ID          string `json:"id"`
	OrderCode   string `json:"orderCode"`
	Subject     string `json:"subject"`
	Status      string `json:"status"`
	StatusLabel string `json:"statusLabel"`
	UnitName    string `json:"unitName"`
	CreatedAt   string `json:"createdAt"`
	DaysOpen    int    `json:"daysOpen"`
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

// GET /api/public/scorecard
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
			Overview: gin.H{
				"totalOrders":      total,
				"completedOrders":  completed,
				"inProgressOrders": inProgress,
				"waitingApproval":  waitingApproval,
				"completionRate":   completionRate,
			},
			Compare: gin.H{
				"totalOrders":      prevTotal,
				"completedOrders":  prevCompleted,
				"inProgressOrders": prevInProgress,
				"waitingApproval":  prevWaiting,
				"completionRate":   prevCompletionRate,
				"from":             previousFrom.Format("2006-01-02"),
				"to":               previousTo.Add(-time.Second).Format("2006-01-02"),
			},
			ByStatus: byStatus,
			Monthly:  monthly,
			Metrics:  metrics,
		},
	})
}

// GET /api/public/orders?segment=in_progress&range=6m&limit=20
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
