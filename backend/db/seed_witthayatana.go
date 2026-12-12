package db

import (
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

// defaultPositionStandingRules defines the official OTEPC mapping
// between each position and its allowed academic standings.
var defaultPositionStandingRules = map[string][]string{
	"ครู": {
		"ไม่มีวิทยฐานะ",
		"ชำนาญการ",
		"ชำนาญการพิเศษ",
		"เชี่ยวชาญ",
		"เชี่ยวชาญพิเศษ",
	},
	"รองผู้อำนวยการสถานศึกษา": {
		"ชำนาญการพิเศษ",
		"เชี่ยวชาญ",
	},
	"ผู้อำนวยการสถานศึกษา": {
		"ชำนาญการ",
		"ชำนาญการพิเศษ",
		"เชี่ยวชาญ",
		"เชี่ยวชาญพิเศษ",
	},
	"ศึกษานิเทศก์": {
		"ไม่มีวิทยฐานะ",
		"ชำนาญการ",
		"ชำนาญการพิเศษ",
		"เชี่ยวชาญ",
	},
	"รองผู้อำนวยการเขตพื้นที่การศึกษา": {
		"ชำนาญการพิเศษ",
		"เชี่ยวชาญ",
	},
	"ผู้อำนวยการเขตพื้นที่การศึกษา": {
		"ชำนาญการพิเศษ",
		"เชี่ยวชาญ",
		"เชี่ยวชาญพิเศษ",
	},
}

// seedWitthayatanaMaster seeds default ตำแหน่ง, วิทยฐานะ (including ไม่มีวิทยฐานะ),
// and their official OTEPC links while preserving future admin edits.
func seedWitthayatanaMaster(tx *gorm.DB) error {
	var posCount int64
	if err := tx.Model(&models.PersonnelPosition{}).Where("deleted_at IS NULL").Count(&posCount).Error; err != nil {
		return err
	}
	if posCount == 0 {
		defaults := []models.PersonnelPosition{
			{Name: "ครู", SortOrder: 1, IsActive: true},
			{Name: "รองผู้อำนวยการสถานศึกษา", SortOrder: 2, IsActive: true},
			{Name: "ผู้อำนวยการสถานศึกษา", SortOrder: 3, IsActive: true},
			{Name: "ศึกษานิเทศก์", SortOrder: 4, IsActive: true},
			{Name: "รองผู้อำนวยการเขตพื้นที่การศึกษา", SortOrder: 5, IsActive: true},
			{Name: "ผู้อำนวยการเขตพื้นที่การศึกษา", SortOrder: 6, IsActive: true},
		}
		for _, p := range defaults {
			var existing models.PersonnelPosition
			if err := tx.Unscoped().Where("name = ?", p.Name).First(&existing).Error; err == nil {
				if err := tx.Unscoped().Model(&existing).Updates(map[string]any{
					"deleted_at":    nil,
					"deleted_by_id": nil,
					"sort_order":    p.SortOrder,
					"is_active":     true,
				}).Error; err != nil {
					return err
				}
			} else if err := tx.Create(&p).Error; err != nil {
				return err
			}
		}
	}

	// Ensure "ไม่มีวิทยฐานะ" exists; if it's newly added, apply official sort_order & link rules once.
	var noStanding models.AcademicStanding
	noStandingErr := tx.Unscoped().Where("name = ?", "ไม่มีวิทยฐานะ").First(&noStanding).Error
	upgradingFromInitialSeed := noStandingErr == gorm.ErrRecordNotFound

	if upgradingFromInitialSeed {
		standings := []models.AcademicStanding{
			{Name: "ไม่มีวิทยฐานะ", SortOrder: 1, IsActive: true},
			{Name: "ชำนาญการ", SortOrder: 2, IsActive: true},
			{Name: "ชำนาญการพิเศษ", SortOrder: 3, IsActive: true},
			{Name: "เชี่ยวชาญ", SortOrder: 4, IsActive: true},
			{Name: "เชี่ยวชาญพิเศษ", SortOrder: 5, IsActive: true},
		}
		for _, s := range standings {
			var existing models.AcademicStanding
			if err := tx.Unscoped().Where("name = ?", s.Name).First(&existing).Error; err == nil {
				if err := tx.Unscoped().Model(&existing).Updates(map[string]any{
					"deleted_at":    nil,
					"deleted_by_id": nil,
					"sort_order":    s.SortOrder,
					"is_active":     true,
				}).Error; err != nil {
					return err
				}
			} else if err := tx.Create(&s).Error; err != nil {
				return err
			}
		}
	}

	var linkCount int64
	if err := tx.Model(&models.PositionStanding{}).Where("deleted_at IS NULL").Count(&linkCount).Error; err != nil {
		return err
	}

	if linkCount == 0 || upgradingFromInitialSeed {
		var positions []models.PersonnelPosition
		var standings []models.AcademicStanding
		if err := tx.Where("deleted_at IS NULL").Find(&positions).Error; err != nil {
			return err
		}
		if err := tx.Where("deleted_at IS NULL").Find(&standings).Error; err != nil {
			return err
		}

		posByName := make(map[string]models.PersonnelPosition, len(positions))
		for _, p := range positions {
			posByName[p.Name] = p
		}
		stByName := make(map[string]models.AcademicStanding, len(standings))
		for _, s := range standings {
			stByName[s.Name] = s
		}

		// Clear old initial 6x4 links cleanly when upgrading so exact OTEPC rules apply.
		if upgradingFromInitialSeed && linkCount > 0 {
			if err := tx.Model(&models.PositionStanding{}).Where("deleted_at IS NULL").
				Update("deleted_by_id", "SYSTEM").Error; err != nil {
				return err
			}
			if err := tx.Where("deleted_at IS NULL").Delete(&models.PositionStanding{}).Error; err != nil {
				return err
			}
		}

		for posName, allowedNames := range defaultPositionStandingRules {
			pos, ok := posByName[posName]
			if !ok {
				continue
			}
			for _, stName := range allowedNames {
				st, ok := stByName[stName]
				if !ok {
					continue
				}
				var existing models.PositionStanding
				err := tx.Where("position_id = ? AND standing_id = ? AND deleted_at IS NULL", pos.ID, st.ID).
					First(&existing).Error
				if err == gorm.ErrRecordNotFound {
					if err := tx.Create(&models.PositionStanding{
						PositionID: pos.ID,
						StandingID: st.ID,
					}).Error; err != nil {
						return err
					}
				} else if err != nil {
					return err
				}
			}
		}
	}

	return nil
}
