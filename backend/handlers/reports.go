package handlers

import (
	"fmt"
	"net/http"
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
	GroupID   string `json:"groupId"`
	GroupName string `json:"groupName"`
	Count     int64  `json:"count"`
}

type summaryData struct {
	Label    string             `json:"label"`
	From     time.Time          `json:"from"`
	To       time.Time          `json:"to"`
	Total    int64              `json:"total"`
	ByStatus map[string]int64   `json:"byStatus"`
	ByGroup  []groupStat        `json:"byGroup"`
	ByType   map[string]int64   `json:"byType"`
}

// GET /api/reports/summary?period=monthly&year=2568&month=4
func SummaryReport(c *gin.Context) {
	_, role, _ := middleware.GetClaims(c)
	if role == models.RoleStaff || role == models.RoleClerk {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์ดูรายงาน"})
		return
	}

	period := c.DefaultQuery("period", "monthly")
	yearBE := parseIntQuery(c.Query("year"), time.Now().Year()+543)
	month := parseIntQuery(c.Query("month"), int(time.Now().Month()))
	yearCE := yearBE - 543

	var from, to time.Time
	var label string

	switch period {
	case "quarterly":
		// Thai fiscal year quarters: Q1=Oct-Dec, Q2=Jan-Mar, Q3=Apr-Jun, Q4=Jul-Sep
		q := parseIntQuery(c.Query("quarter"), 1)
		fiscalBase := time.Date(yearCE-1, 10, 1, 0, 0, 0, 0, time.UTC)
		from = fiscalBase.AddDate(0, (q-1)*3, 0)
		to = from.AddDate(0, 3, 0)
		label = fmt.Sprintf("ไตรมาส %d ปี %d", q, yearBE)
	case "yearly":
		// Thai fiscal year: Oct(year-1) → Sep(year)
		from = time.Date(yearCE-1, 10, 1, 0, 0, 0, 0, time.UTC)
		to = time.Date(yearCE, 10, 1, 0, 0, 0, 0, time.UTC)
		label = fmt.Sprintf("ปีงบประมาณ %d", yearBE)
	default: // monthly
		from = time.Date(yearCE, time.Month(month), 1, 0, 0, 0, 0, time.UTC)
		to = from.AddDate(0, 1, 0)
		thaiMonths := []string{"", "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
			"พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
			"กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"}
		if month >= 1 && month <= 12 {
			label = fmt.Sprintf("%s %d", thaiMonths[month], yearBE)
		}
	}

	rangeWhere := "orders.created_at >= ? AND orders.created_at < ?"

	var total int64
	db.DB.Model(&models.Order{}).Where(rangeWhere, from, to).Count(&total)

	// By status
	type statusCount struct {
		Status string `json:"status"`
		Count  int64  `json:"count"`
	}
	var statusCounts []statusCount
	db.DB.Model(&models.Order{}).
		Select("status, count(*) as count").
		Where(rangeWhere, from, to).
		Group("status").
		Scan(&statusCounts)
	byStatus := map[string]int64{}
	for _, s := range statusCounts {
		byStatus[s.Status] = s.Count
	}

	// By group
	type groupCount struct {
		GroupID string `json:"groupId"`
		Count   int64  `json:"count"`
	}
	var groupCounts []groupCount
	db.DB.Model(&models.Order{}).
		Select("group_id, count(*) as count").
		Where(rangeWhere, from, to).
		Group("group_id").
		Scan(&groupCounts)

	// Fetch all groups once to map names in memory (much faster than joining every time)
	var allGroups []models.Group
	db.DB.Find(&allGroups)
	groupMap := make(map[string]string)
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
			GroupID:   g.GroupID,
			GroupName: name,
			Count:     g.Count,
		})
	}

	// By order type
	type typeCount struct {
		OrderType string `json:"orderType"`
		Count     int64  `json:"count"`
	}
	var typeCounts []typeCount
	db.DB.Model(&models.Order{}).
		Select("order_type, count(*) as count").
		Where(rangeWhere, from, to).
		Group("order_type").
		Scan(&typeCounts)
	byType := map[string]int64{}
	for _, t := range typeCounts {
		byType[t.OrderType] = t.Count
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": summaryData{
			Label:    label,
			From:     from,
			To:       to,
			Total:    total,
			ByStatus: byStatus,
			ByGroup:  byGroup,
			ByType:   byType,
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
