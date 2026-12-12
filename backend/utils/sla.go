package utils

import (
	"time"

	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

// CheckSLAStatus updates the sla_status of all active orders
func CheckSLAStatus(db *gorm.DB) {
	var orders []models.Order
	// Fetch non-finalized orders
	db.Where("status NOT IN (?)", []string{"PROPOSED"}).Find(&orders)

	now := time.Now()
	for _, order := range orders {
		if order.DueDate == nil {
			continue
		}

		newStatus := "NORMAL"
		if now.After(*order.DueDate) {
			newStatus = "OVERDUE"
		} else if order.DueDate.Sub(now).Hours() < 72 { // 3 days before due
			newStatus = "NEAR_DUE"
		}

		if order.SLAStatus != newStatus {
			db.Model(&order).Update("sla_status", newStatus)
		}
	}
}
