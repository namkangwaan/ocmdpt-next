package handlers

import (
	"net/http"
	"runtime"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
)

// ── Audit Logs ────────────────────────────────────────────────────────

// GET /api/admin/logs
func GetAuditLogs(c *gin.Context) {
	var logs []models.Log
	query := db.DB.Order("created_at DESC").Limit(100)

	if search := c.Query("search"); search != "" {
		like := "%" + search + "%"
		query = query.Where("trace_id = ? OR path ILIKE ? OR ip = ?", search, like, search)
	}

	if err := query.Find(&logs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "error fetching logs"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": logs})
}

// ── Role Groups ───────────────────────────────────────────────────────

// GET /api/admin/roles
func GetRoleGroups(c *gin.Context) {
	var roles []models.RoleGroup
	db.DB.Find(&roles)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": roles})
}

// ── Application Metrics ──────────────────────────────────────────────

var StartTime = time.Now()

// GET /api/admin/metrics
func GetAppMetrics(c *gin.Context) {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)

	metrics := gin.H{
		"system": gin.H{
			"os":         runtime.GOOS,
			"arch":       runtime.GOARCH,
			"cpuCount":   runtime.NumCPU(),
			"goVersion":  runtime.Version(),
			"goroutines": runtime.NumGoroutine(),
		},
		"memory": gin.H{
			"alloc":      m.Alloc / 1024 / 1024,
			"totalAlloc": m.TotalAlloc / 1024 / 1024,
			"sys":        m.Sys / 1024 / 1024,
			"numGC":      m.NumGC,
		},
		"uptime": time.Since(StartTime).String(),
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": metrics})
}
