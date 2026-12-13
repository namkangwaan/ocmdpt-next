package handlers

import (
	"errors"

	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

const group3Name = "กลุ่มงานที่ 3"

// isGroup3ID returns true if the given groupID belongs to "กลุ่มงานที่ 3".
func isGroup3ID(tx *gorm.DB, groupID *string) bool {
	if groupID == nil || *groupID == "" {
		return false
	}
	var count int64
	if err := tx.Model(&models.Group{}).
		Where("id = ? AND group_name = ? AND deleted_at IS NULL", *groupID, group3Name).
		Count(&count).Error; err != nil {
		return false
	}
	return count > 0
}

// hasClerkPrivilege returns true if the user is a CLERK or a STAFF member in Group 3.
func hasClerkPrivilege(role models.Role, groupID *string) bool {
	if role == models.RoleClerk {
		return true
	}
	if role == models.RoleStaff {
		return isGroup3ID(db.DB, groupID)
	}
	return false
}

// enforceClerkGroupLimit enforces at most 1 active CLERK per group, except Group 3.
func enforceClerkGroupLimit(tx *gorm.DB, targetGroupID *string, excludeUserID string) error {
	if targetGroupID == nil || *targetGroupID == "" {
		return nil
	}
	if isGroup3ID(tx, targetGroupID) {
		return nil
	}

	query := tx.Model(&models.User{}).
		Where("group_id = ? AND is_active = ? AND deleted_at IS NULL AND (role = ? OR extra_roles @> ?::jsonb)",
			*targetGroupID, true, models.RoleClerk, `["CLERK"]`)
	if excludeUserID != "" {
		query = query.Where("id != ?", excludeUserID)
	}

	var activeClerkCount int64
	if err := query.Count(&activeClerkCount).Error; err != nil {
		return err
	}
	if activeClerkCount >= 1 {
		return errors.New("กลุ่มงานนี้มีเจ้าหน้าที่ธุรการ (CLERK) อยู่แล้ว (อนุญาตกลุ่มละ 1 คน ยกเว้นกลุ่มงานที่ 3)")
	}
	return nil
}

// scopeOrdersQuery applies role-based scoping to an orders query that already joins
// `LEFT JOIN agencies ON agencies.id = orders.unit_id AND agencies.deleted_at IS NULL`
// and filters `orders.deleted_at IS NULL`.
func scopeOrdersQuery(q *gorm.DB, userID string, role models.Role, groupID *string, agencyID *string, requestedGroupID string) *gorm.DB {
	switch role {
	case models.RoleAgency:
		if agencyID != nil && *agencyID != "" {
			return q.Where("orders.unit_id = ?", *agencyID)
		}
		return q.Where("1 = 0")
	case models.RoleClerk:
		if groupID != nil && *groupID != "" {
			return q.Where("(orders.assigned_to_id = ? OR orders.created_by_id = ? OR COALESCE(agencies.group_id::text, orders.group_id::text) = ?)", userID, userID, *groupID)
		}
		return q.Where("(orders.assigned_to_id = ? OR orders.created_by_id = ?)", userID, userID)
	case models.RoleStaff:
		if hasClerkPrivilege(role, groupID) {
			if groupID != nil && *groupID != "" {
				return q.Where("(orders.assigned_to_id = ? OR orders.created_by_id = ? OR COALESCE(agencies.group_id::text, orders.group_id::text) = ?)", userID, userID, *groupID)
			}
			return q.Where("(orders.assigned_to_id = ? OR orders.created_by_id = ?)", userID, userID)
		}
		if groupID != nil && *groupID != "" {
			return q.Where("(orders.assigned_to_id = ? OR COALESCE(agencies.group_id::text, orders.group_id::text) = ?)", userID, *groupID)
		}
		return q.Where("orders.assigned_to_id = ?", userID)
	case models.RoleHead:
		// Security invariant: always scope HEAD strictly to agencies.group_id = *groupID.
		if groupID != nil && *groupID != "" {
			return q.Where("agencies.group_id = ?", *groupID)
		}
		return q.Where("1 = 0")
	default: // ADMIN, DIRECTOR
		if requestedGroupID != "" {
			return q.Where("COALESCE(agencies.group_id::text, orders.group_id::text) = ?", requestedGroupID)
		}
		return q
	}
}
