package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
)

// GET /api/analytics/strategic
func GetStrategicInsights(c *gin.Context) {
	// 1. Avg processing time per group (Bottleneck analysis)
	var timeInsights []map[string]interface{}
	db.DB.Raw(`
		SELECT g.group_name, AVG(EXTRACT(EPOCH FROM (o.updated_at - o.created_at))/86400)::numeric(10,2) as avg_days
		FROM orders o
		JOIN agencies a ON o.unit_id = a.id
		JOIN groups g ON a.group_id = g.id
		WHERE o.status = 'PROPOSED'
		GROUP BY g.group_name
	`).Scan(&timeInsights)

	// 2. Unit Performance (Error/Revision Rate)
	// We count how many times an order went back to 'REQUESTING_INFO' or 'RECEIVED'
	var unitIssues []map[string]interface{}
	db.DB.Raw(`
		SELECT a.unit_name, COUNT(h.id) as revision_count
		FROM status_histories h
		JOIN orders o ON h.order_id = o.id
		JOIN agencies a ON o.unit_id = a.id
		WHERE h.to_status IN ('REQUESTING_INFO', 'RECEIVED')
		GROUP BY a.unit_name
		ORDER BY revision_count DESC
		LIMIT 10
	`).Scan(&unitIssues)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"bottlenecks":  timeInsights,
			"topRevisions": unitIssues,
		},
	})
}
