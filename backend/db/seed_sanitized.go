//go:build !local_seeds

package db

import (
	"errors"
	"fmt"

	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
	"gorm.io/gorm"
)

func seedGroup2StaffAgencies(tx *gorm.DB) error {
	return seedDevGroupStaffAndAgencies(tx, "กลุ่มงานที่ 2", "u2001", "เจ้าหน้าที่ตรวจสอบ กลุ่ม 2 (ตัวอย่าง)")
}

func seedGroups134StaffAgencies(tx *gorm.DB) error {
	if err := seedDevGroupStaffAndAgencies(tx, "กลุ่มงานที่ 1", "u1001", "เจ้าหน้าที่ตรวจสอบ กลุ่ม 1 (ตัวอย่าง 1)"); err != nil {
		return err
	}
	if err := seedDevGroupStaffAndAgencies(tx, "กลุ่มงานที่ 1", "u1002", "เจ้าหน้าที่ตรวจสอบ กลุ่ม 1 (ตัวอย่าง 2)"); err != nil {
		return err
	}
	if err := seedDevGroupStaffAndAgencies(tx, "กลุ่มงานที่ 1", "u1005", "เจ้าหน้าที่ธุรการ กลุ่ม 1 (ตัวอย่าง)", models.RoleClerk); err != nil {
		return err
	}
	if err := seedDevGroupStaffAndAgencies(tx, "กลุ่มงานที่ 3", "u3001", "เจ้าหน้าที่ตรวจสอบ กลุ่ม 3 (ตัวอย่าง)"); err != nil {
		return err
	}
	return seedDevGroupStaffAndAgencies(tx, "กลุ่มงานที่ 4", "u4001", "เจ้าหน้าที่ตรวจสอบ กลุ่ม 4 (ตัวอย่าง)")
}

func seedGroupHeadsAndEmails(tx *gorm.DB) error {
	specs := []struct {
		groupName string
		username  string
		fullname  string
	}{
		{"กลุ่มงานที่ 1", "head1", "หัวหน้ากลุ่มงานที่ 1 (ตัวอย่าง)"},
		{"กลุ่มงานที่ 2", "head2", "หัวหน้ากลุ่มงานที่ 2 (ตัวอย่าง)"},
		{"กลุ่มงานที่ 3", "head3", "หัวหน้ากลุ่มงานที่ 3 (ตัวอย่าง)"},
		{"กลุ่มงานที่ 4", "head4", "หัวหน้ากลุ่มงานที่ 4 (ตัวอย่าง)"},
	}
	hashedPassword, err := utils.HashPasswordWithPepper("password_admin")
	if err != nil {
		return err
	}
	for _, s := range specs {
		var grp models.Group
		if err := tx.Where("group_name = ? AND deleted_at IS NULL", s.groupName).First(&grp).Error; err != nil {
			continue
		}
		var existing models.User
		err := tx.Unscoped().Where("username = ?", s.username).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		u := models.User{
			Username: s.username,
			Password: hashedPassword,
			Fullname: s.fullname,
			Role:     models.RoleHead,
			GroupID:  &grp.ID,
			Email:    fmt.Sprintf("%s@example.local", s.username),
			IsActive: true,
		}
		if err := tx.Create(&u).Error; err != nil {
			return err
		}
	}
	return nil
}

func seedDevGroupStaffAndAgencies(tx *gorm.DB, groupName, username, fullname string, roleOverride ...models.Role) error {
	var grp models.Group
	if err := tx.Where("group_name = ? AND deleted_at IS NULL", groupName).First(&grp).Error; err != nil {
		return nil
	}
	role := models.RoleStaff
	if len(roleOverride) > 0 {
		role = roleOverride[0]
	}
	hashedPassword, err := utils.HashPasswordWithPepper("password_admin")
	if err != nil {
		return err
	}
	var user models.User
	err = tx.Unscoped().Where("username = ?", username).First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		user = models.User{
			Username: username,
			Password: hashedPassword,
			Fullname: fullname,
			Role:     role,
			GroupID:  &grp.ID,
			Email:    fmt.Sprintf("%s@example.local", username),
			IsActive: true,
		}
		if err := tx.Create(&user).Error; err != nil {
			return err
		}
	} else if err != nil {
		return err
	}

	if role != models.RoleStaff {
		return nil
	}
	var agencies []models.Agency
	if err := tx.Where("group_id = ? AND deleted_at IS NULL", grp.ID).Limit(5).Find(&agencies).Error; err != nil {
		return err
	}
	for _, ag := range agencies {
		var cnt int64
		if err := tx.Model(&models.StaffAgency{}).
			Where("user_id = ? AND agency_id = ? AND deleted_at IS NULL", user.ID, ag.ID).
			Count(&cnt).Error; err != nil {
			return err
		}
		if cnt == 0 {
			if err := tx.Create(&models.StaffAgency{
				UserID:   user.ID,
				AgencyID: ag.ID,
				GroupID:  &grp.ID,
			}).Error; err != nil {
				return err
			}
		}
	}
	return nil
}
