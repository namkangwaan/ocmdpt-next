package handlers

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

type actionRow struct {
	ID        string     `json:"id"`
	OrderCode string     `json:"orderCode"`
	Subject   string     `json:"subject"`
	Action    string     `json:"action"`
	SLAStatus string     `json:"slaStatus"`
	DueDate   *time.Time `json:"dueDate"`
}

type actionPage struct {
	Success  bool             `json:"success"`
	Data     []actionRow      `json:"data"`
	Counts   map[string]int64 `json:"counts"`
	Page     int              `json:"page"`
	PageSize int              `json:"pageSize"`
}

// One row per order. Approval takes precedence over personal work, then monitoring.
// EXISTS avoids multiplying rows when a case has several request rounds.
const actionProjection = `orders.id, orders.order_code, orders.subject, orders.sla_status, orders.due_date, orders.created_at,
 CASE
 WHEN ? AND orders.status='REQUESTING_INFO' THEN 'respond'
 WHEN orders.status='DRAFT' AND (? OR (? AND EXISTS (SELECT 1 FROM staff_agencies s WHERE s.agency_id=orders.unit_id AND s.user_id=? AND s.deleted_at IS NULL))) THEN 'receive'
 WHEN ? AND EXISTS (SELECT 1 FROM order_info_requests r WHERE r.order_id=orders.id AND r.deleted_at IS NULL AND r.status='PENDING_HEAD') THEN 'review'
 WHEN ? AND orders.status='RECEIVED' AND orders.assigned_to_id IS NULL THEN 'assign'
 WHEN ? AND orders.assigned_to_id=? AND orders.status IN ('ASSIGNED','AUDITING','AUDIT_FINISHED','INFO_RECEIVED','WAITING_APPROVAL')
 AND NOT EXISTS (SELECT 1 FROM order_info_requests r WHERE r.order_id=orders.id AND r.deleted_at IS NULL AND r.status='PENDING_HEAD')
 THEN CASE orders.status WHEN 'ASSIGNED' THEN 'accept' WHEN 'INFO_RECEIVED' THEN 'recheck' ELSE 'inspect' END
 WHEN ? AND orders.status NOT IN ('DRAFT','PROPOSED') AND (orders.sla_status IN ('OVERDUE','NEAR_DUE') OR orders.status='WAITING_APPROVAL') THEN 'monitor'
 END AS action`

func scopedActions(c *gin.Context) *gorm.DB {
	uid, role, group := middleware.GetClaims(c)
	head := role == models.RoleHead
	admin := role == models.RoleAdmin
	agency := role == models.RoleAgency
	clerk := hasClerkPrivilege(role, group)
	staff := middleware.HasRole(c, models.RoleStaff)
	q := db.DB.Model(&models.Order{}).Joins("LEFT JOIN agencies ON agencies.id=orders.unit_id AND agencies.deleted_at IS NULL").Where("orders.deleted_at IS NULL AND orders.status <> ?", models.StatusProposed)
	q = scopeOrdersQuery(q, uid, role, group, middleware.GetAgencyID(c), "")
	q = q.Select(actionProjection, agency, clerk || admin || head, role == models.RoleStaff, uid, head || admin, head, staff && !agency, uid, head || admin || role == models.RoleDirector)
	return db.DB.Table("(?) AS work", q).Where("action IS NOT NULL")
}

// ListActions godoc
// @Summary คิวงานที่ต้องดำเนินการทุกปีตามสิทธิ์ปัจจุบัน
// @Tags Dashboard
// @Security ApiKeyAuth
// @Produce json
// @Param action query string false "Queue" Enums(respond,receive,review,assign,accept,recheck,inspect,monitor)
// @Param page query int false "Page (1-based)"
// @Success 200 {object} actionPage
// @Failure 400 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /actions [get]
func ListActions(c *gin.Context) {
	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	filter := c.Query("action")
	switch filter {
	case "", "respond", "receive", "review", "assign", "accept", "recheck", "inspect", "monitor":
	default:
		page = 0
	}
	if err != nil || page < 1 || page > 10000000 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ตัวกรองหรือเลขหน้าไม่ถูกต้อง"})
		return
	}
	result := actionPage{Success: true, Counts: map[string]int64{}, Data: []actionRow{}, Page: page, PageSize: 5}
	var groups []struct {
		Action string
		Total  int64
	}
	q := scopedActions(c)
	if err := q.Session(&gorm.Session{}).Select("action, count(*) AS total").Group("action").Scan(&groups).Error; err != nil {
		c.JSON(500, gin.H{"success": false, "message": "นับงานไม่สำเร็จ"})
		return
	}
	for _, g := range groups {
		result.Counts[g.Action] = g.Total
	}
	if filter != "" {
		q = q.Where("action = ?", filter)
	}
	if err := q.Order("CASE sla_status WHEN 'OVERDUE' THEN 0 WHEN 'NEAR_DUE' THEN 1 ELSE 2 END, due_date ASC NULLS LAST, created_at, id").Offset((page - 1) * result.PageSize).Limit(result.PageSize).Scan(&result.Data).Error; err != nil {
		c.JSON(500, gin.H{"success": false, "message": "โหลดคิวงานไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, result)
}
