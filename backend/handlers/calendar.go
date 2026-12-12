package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

type CalendarEvent struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Start     time.Time `json:"start"`
	End       time.Time `json:"end"`
	Status    string    `json:"status"`
	SLAStatus string    `json:"slaStatus"`
	UnitName  string    `json:"unitName"`
}

// GET /api/calendar/events
func GetCalendarEvents(c *gin.Context) {
	userID, role, groupID := middleware.GetClaims(c)
	
	var orders []models.Order
	query := db.DB.Preload("Unit").Where("due_date IS NOT NULL")

	// Filter by Role/Group
	if role == models.RoleStaff || role == models.RoleClerk {
		query = query.Where("assigned_to_id = ?", userID)
	} else if role == models.RoleHead && groupID != nil {
		query = query.Joins("JOIN agencies ON agencies.id = orders.unit_id").
			Where("agencies.group_id = ?", *groupID)
	}

	if err := query.Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "error fetching events"})
		return
	}

	events := make([]CalendarEvent, len(orders))
	for i, o := range orders {
		events[i] = CalendarEvent{
			ID:        o.ID,
			Title:     o.OrderCode + ": " + o.Subject,
			Start:     *o.DueDate,
			End:       *o.DueDate,
			Status:    string(o.Status),
			SLAStatus: o.SLAStatus,
			UnitName:  o.Unit.UnitName,
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": events})
}
