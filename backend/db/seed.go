package db

import (
	"errors"
	"fmt"
	"math/rand"
	"time"

	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
	"gorm.io/gorm"
)

func SeedMockData() error {
	// Seed random number generator
	rand.Seed(time.Now().UnixNano())

	return DB.Transaction(func(tx *gorm.DB) error {
		// 1. Groups
		groupIDs, err := seedGroups(tx)
		if err != nil {
			return err
		}

		// 2. Agencies (Massive Generation)
		agencies, err := seedAgencies(tx, groupIDs)
		if err != nil {
			return err
		}

		// 3. Order Types
		if err := seedOrderTypes(tx); err != nil {
			return err
		}

		// 4. Users
		if err := seedUsers(tx, groupIDs); err != nil {
			return err
		}

		if err := seedGroup2StaffAgencies(tx); err != nil {
			return err
		}

		if err := seedGroups134StaffAgencies(tx); err != nil {
			return err
		}

		if err := seedGroupHeadsAndEmails(tx); err != nil {
			return err
		}

		if err := cleanupGroup5(tx); err != nil {
			return err
		}

		if err := seedOtepcAffiliation(tx); err != nil {
			return err
		}

		if err := cleanupDuplicateSpmAgencies(tx); err != nil {
			return err
		}

		if err := seedAgencyPilotUsers(tx); err != nil {
			return err
		}

		if err := seedWitthayatanaMaster(tx); err != nil {
			return err
		}

		if err := seedOrderSubjects(tx); err != nil {
			return err
		}

		_ = agencies // used in seeding logic
		return nil
	})
}

func seedGroups(tx *gorm.DB) ([]string, error) {
	groups := []models.Group{
		{GroupName: "กลุ่มงานที่ 1", Description: "บริหารงานบุคคลเขตพื้นที่การศึกษาประถมศึกษา"},
		{GroupName: "กลุ่มงานที่ 2", Description: "บริหารงานบุคคลเขตพื้นที่การศึกษามัธยมศึกษา"},
		{GroupName: "กลุ่มงานที่ 3", Description: "บริหารงานบุคคลส่วนกลางและจังหวัด"},
		{GroupName: "กลุ่มงานที่ 4", Description: "บริหารงานบุคคลสังกัดอื่นๆ และส่งเสริมการเรียนรู้"},
		{GroupName: "กลุ่มเทคโนฯ", Description: "ศูนย์เทคโนโลยีสารสนเทศและการสื่อสาร"},
	}

	var ids []string
	for _, g := range groups {
		var existing models.Group
		if err := tx.Where("group_name = ?", g.GroupName).FirstOrCreate(&existing, g).Error; err != nil {
			return nil, err
		}
		ids = append(ids, existing.ID)
	}
	return ids, nil
}

func seedOrderTypes(tx *gorm.DB) error {
	types := []models.OrderType{
		{TypeName: "บรรจุแต่งตั้ง", Description: "คำสั่งบรรจุและแต่งตั้งข้าราชการครูและบุคลากรทางการศึกษา", SortOrder: 1, IsActive: true},
		{TypeName: "บรรจุกลับเข้ารับราชการ", Description: "คำสั่งบรรจุและแต่งตั้งผู้เคยรับราชการกลับเข้ารับราชการ", SortOrder: 2, IsActive: true},
		{TypeName: "แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู", Description: "คำสั่งแต่งตั้งผู้ผ่านการเตรียมความพร้อมและพัฒนาอย่างเข้มให้ดำรงตำแหน่งครู", SortOrder: 3, IsActive: true},
		{TypeName: "เลื่อนเงินเดือน", Description: "คำสั่งเลื่อนเงินเดือนข้าราชการครูและบุคลากรทางการศึกษา", SortOrder: 4, IsActive: true},
		{TypeName: "ปรับอัตราเงินเดือน", Description: "คำสั่งปรับอัตราเงินเดือนตามคุณวุฒิหรือตามเกณฑ์ที่ ก.ค.ศ. กำหนด", SortOrder: 5, IsActive: true},
		{TypeName: "เปลี่ยนตำแหน่ง", Description: "คำสั่งเปลี่ยนตำแหน่งข้าราชการครูและบุคลากรทางการศึกษา", SortOrder: 6, IsActive: true},
		{TypeName: "ย้ายและแต่งตั้ง", Description: "คำสั่งย้ายและแต่งตั้งข้าราชการครูและบุคลากรทางการศึกษา", SortOrder: 7, IsActive: true},
		{TypeName: "การโอน", Description: "คำสั่งรับโอนหรือให้โอนข้าราชการและพนักงานส่วนท้องถิ่น", SortOrder: 8, IsActive: true},
		{TypeName: "วิทยฐานะ", Description: "คำสั่งให้มีหรือเลื่อนวิทยฐานะ", SortOrder: 9, IsActive: true},
		{TypeName: "ตัดโอนตำแหน่งและอัตราเงินเดือน", Description: "คำสั่งตัดโอนตำแหน่งและอัตราเงินเดือนข้าราชการครูและบุคลากรทางการศึกษา", SortOrder: 10, IsActive: true},
		{TypeName: "ปรับปรุงการกำหนดตำแหน่ง", Description: "คำสั่งปรับปรุงการกำหนดตำแหน่งข้าราชการครูและบุคลากรทางการศึกษา", SortOrder: 11, IsActive: true},
		{TypeName: "ออกจากราชการ", Description: "คำสั่งอนุญาตให้ลาออก เกษียณอายุ หรือให้ออกจากราชการ", SortOrder: 12, IsActive: true},
		{TypeName: "อื่นๆ", Description: "คำสั่งอื่นๆ ที่เกี่ยวข้องกับการบริหารงานบุคคล", SortOrder: 13, IsActive: true},
	}

	obsolete := []string{"บรรจุและแต่งตั้ง", "ย้ายและโอน", "วินัยและอุทธรณ์"}
	if err := tx.Model(&models.OrderType{}).Where("type_name IN ?", obsolete).Update("is_active", false).Error; err != nil {
		return err
	}

	for _, t := range types {
		var existing models.OrderType
		// Create missing types only. An existing type keeps the description, order and
		// active flag an admin set (Unscoped, so a deleted type is not re-created).
		if err := tx.Unscoped().Where("type_name = ?", t.TypeName).First(&existing).Error; err != nil {
			if err := tx.Create(&t).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func seedAgencies(tx *gorm.DB, targetGroupIDs []string) ([]models.Agency, error) {
	// Filter out "กลุ่มเทคโนฯ" from agency assignment to keep it for admins/staff only
	var filteredGroupIDs []string
	for _, id := range targetGroupIDs {
		var g models.Group
		tx.First(&g, "id = ?", id)
		if g.GroupName != "กลุ่มเทคโนฯ" {
			filteredGroupIDs = append(filteredGroupIDs, id)
		}
	}

	provinces := []string{
		"กรุงเทพมหานคร", "สมุทรปราการ", "นนทบุรี", "ปทุมธานี", "พระนครศรีอยุธยา", "อ่างทอง", "ลพบุรี", "สิงห์บุรี", "ชัยนาท", "สระบุรี",
		"ชลบุรี", "ระยอง", "จันทบุรี", "ตราด", "ฉะเชิงเทรา", "ปราจีนบุรี", "นครนายก", "สระแก้ว",
		"นครราชสีมา", "บุรีรัมย์", "สุรินทร์", "ศรีสะเกษ", "อุบลราชธานี", "ยโสธร", "ชัยภูมิ", "อำนาจเจริญ", "บึงกาฬ", "หนองบัวลำภู", "ขอนแก่น", "อุดรธานี", "เลย", "หนองคาย", "มหาสารคาม", "ร้อยเอ็ด", "กาฬสินธุ์", "สกลนคร", "นครพนม", "มุกดาหาร",
		"เชียงใหม่", "ลำพูน", "ลำปาง", "อุตรดิตถ์", "แพร่", "น่าน", "พะเยา", "เชียงราย", "แม่ฮ่องสอน", "นครสวรรค์", "อุทัยธานี", "กำแพงเพชร", "ตาก", "สุโขทัย", "พิษณุโลก", "พิจิตร", "เพชรบูรณ์",
		"ราชบุรี", "กาญจนบุรี", "สุพรรณบุรี", "นครปฐม", "สมุทรสาคร", "สมุทรสงคราม", "เพชรบุรี", "ประจวบคีรีขันธ์",
		"นครศรีธรรมราช", "กระบี่", "พังงา", "ภูเก็ต", "สุราษฎร์ธานี", "ระนอง", "ชุมพร", "สงขลา", "สตูล", "ตรัง", "พัทลุง", "ปัตตานี", "ยะลา", "นราธิวาส",
	}

	type agencyData struct {
		name   string
		code   string
		short  string
		parent string
	}

	var agenciesToSeed []agencyData
	agenciesToSeed = append(agenciesToSeed, agencyData{"สำนักงานบริหารการศึกษาพิเศษ", "OBEC-SPECIAL", "สศศ.", "OBEC"})

	for _, p := range provinces {
		maxArea := 1
		if p == "กรุงเทพมหานคร" || p == "นครราชสีมา" || p == "อุบลราชธานี" || p == "ขอนแก่น" || p == "เชียงใหม่" {
			maxArea = 3
		}
		for i := 1; i <= maxArea; i++ {
			areaStr := ""
			if maxArea > 1 || p == "กรุงเทพมหานคร" {
				areaStr = fmt.Sprintf(" เขต %d", i)
			}
			agenciesToSeed = append(agenciesToSeed, agencyData{
				fmt.Sprintf("สำนักงานเขตพื้นที่การศึกษาประถมศึกษา%s%s", p, areaStr),
				fmt.Sprintf("สพป-%s-%d", p, i),
				fmt.Sprintf("สพป. %s %d", p, i),
				"OBEC",
			})
		}
	}

	for _, p := range provinces {
		agenciesToSeed = append(agenciesToSeed, agencyData{
			fmt.Sprintf("สำนักงานเขตพื้นที่การศึกษามัธยมศึกษา%s", p),
			fmt.Sprintf("สพม-%s", p),
			fmt.Sprintf("สพม. %s", p),
			"OBEC",
		})
	}

	for _, p := range provinces {
		agenciesToSeed = append(agenciesToSeed, agencyData{
			fmt.Sprintf("สำนักงานศึกษาธิการจังหวัด%s", p),
			fmt.Sprintf("OPS-%s", p),
			fmt.Sprintf("ศธจ.%s", p),
			"OPS",
		})
	}

	agenciesToSeed = append(agenciesToSeed, agencyData{"สำนักงานคณะกรรมการการอาชีวศึกษา", "OVEC-MAIN", "สอศ.", "OVEC"})
	agenciesToSeed = append(agenciesToSeed, agencyData{"กรมส่งเสริมการเรียนรู้", "DOLE-MAIN", "สกร.", "DOLE"})
	for _, p := range provinces {
		agenciesToSeed = append(agenciesToSeed, agencyData{
			fmt.Sprintf("สำนักงานส่งเสริมการเรียนรู้ประจำจังหวัด%s", p),
			fmt.Sprintf("DOLE-%s", p),
			fmt.Sprintf("สกร.จังหวัด%s", p),
			"DOLE",
		})
	}

	rand.Shuffle(len(agenciesToSeed), func(i, j int) {
		agenciesToSeed[i], agenciesToSeed[j] = agenciesToSeed[j], agenciesToSeed[i]
	})

	var seededAgencies []models.Agency
	for i, data := range agenciesToSeed {
		groupIdx := i % len(filteredGroupIDs)
		g := filteredGroupIDs[groupIdx]

		agency := models.Agency{
			UnitName:          data.name,
			AffiliationCode:   data.code,
			ParentAffiliation: data.parent,
			ShortName:         data.short,
			GroupID:           &g,
		}

		// Create missing agencies only. The shuffle above is random per boot, so writing
		// group_id to existing rows would move agencies between groups on every restart.
		// Unscoped, so an agency an admin deleted is not re-created.
		if err := tx.Unscoped().Where("unit_name = ?", data.name).FirstOrCreate(&agency).Error; err != nil {
			return nil, err
		}
		seededAgencies = append(seededAgencies, agency)
	}

	return seededAgencies, nil
}

func seedUsers(tx *gorm.DB, groupIDs []string) error {
	hashedPassword, err := utils.HashPasswordWithPepper("password_admin")
	if err != nil {
		return err
	}

	// 1. Admin - belongs to "กลุ่มเทคโนฯ"
	var techGroup models.Group
	tx.Where("group_name = ?", "กลุ่มเทคโนฯ").First(&techGroup)
	
	admin := models.User{
		Username: "admin",
		Password: hashedPassword,
		Fullname: "ผู้ดูแลระบบกลาง",
		Role:     models.RoleAdmin,
		Email:    "admin@local",
		GroupID:  &techGroup.ID,
		IsActive: true,
	}
	// Create the admin once. An existing admin is left exactly as an admin set it,
	// password included. Unscoped so a soft-deleted admin is left alone instead of
	// hitting the username unique index.
	var existingAdmin models.User
	if err := tx.Unscoped().Where("username = ?", "admin").First(&existingAdmin).Error; err != nil {
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if err := tx.Create(&admin).Error; err != nil {
			return err
		}
	}

	// 2. Mock Users (Original 20 users)
	roles := []models.Role{models.RoleDirector, models.RoleHead, models.RoleStaff, models.RoleClerk}
	for i := 1; i <= 20; i++ {
		username := fmt.Sprintf("user%03d", i)
		role := roles[(i-1)%len(roles)]
		var gid *string
		if len(groupIDs) > 0 && role != models.RoleDirector {
			g := groupIDs[(i-1)%len(groupIDs)]
			gid = &g
		}

		user := models.User{
			Username: username,
			Password: hashedPassword,
			Fullname: fmt.Sprintf("เจ้าหน้าที่ทดสอบ %03d", i),
			Role:     role,
			GroupID:  gid,
			IsActive: true,
			Email:    fmt.Sprintf("%s@local", username),
		}
		var existing models.User
		if err := tx.Unscoped().Where("username = ?", username).First(&existing).Error; err != nil {
			if err := tx.Create(&user).Error; err != nil {
				return err
			}
		}
	}

	// 3. Special Request: 5 Users in "กลุ่มงานที่ 4" (Roles: HEAD, STAFF, CLERK)
	var group4 models.Group
	tx.Where("group_name = ?", "กลุ่มงานที่ 4").First(&group4)
	
	specialRoles := []models.Role{models.RoleHead, models.RoleStaff, models.RoleStaff, models.RoleStaff, models.RoleClerk}
	for i, role := range specialRoles {
		idx := i + 101
		username := fmt.Sprintf("user%d", idx)
		user := models.User{
			Username: username,
			Password: hashedPassword,
			Fullname: fmt.Sprintf("เจ้าหน้าที่กลุ่ม 4 ท่านที่ %d", i+1),
			Role:     role,
			GroupID:  &group4.ID,
			IsActive: true,
			Email:    fmt.Sprintf("%s@local", username),
		}
		var existingSpecial models.User
		if err := tx.Unscoped().Where("username = ?", username).First(&existingSpecial).Error; err != nil {
			if err := tx.Create(&user).Error; err != nil {
				return err
			}
		}
	}

	// 4. Enforce CLERK policy: at most 1 active CLERK per group (except Group 3)
	var allGroups []models.Group
	if err := tx.Where("deleted_at IS NULL").Find(&allGroups).Error; err == nil {
		for _, g := range allGroups {
			if g.GroupName == "กลุ่มงานที่ 3" {
				continue
			}
			var clerks []models.User
			if err := tx.Where("group_id = ? AND role = ? AND is_active = true AND deleted_at IS NULL", g.ID, models.RoleClerk).
				Order("username ASC").Find(&clerks).Error; err == nil && len(clerks) > 1 {
				for _, extra := range clerks[1:] {
					tx.Model(&extra).Update("role", models.RoleStaff)
				}
			}
		}
	}

	return nil
}

// cleanupGroup5 soft-deletes Group 5 and its staff using AGENT tracking, and unassigns its agencies.
func cleanupGroup5(tx *gorm.DB) error {
	var group5 models.Group
	if err := tx.Where("group_name = ? AND deleted_at IS NULL", "กลุ่มงานที่ 5").First(&group5).Error; err != nil {
		return nil // already deleted or not present
	}

	var mappings []models.StaffAgency
	if err := tx.Where("group_id = ? AND deleted_at IS NULL", group5.ID).Find(&mappings).Error; err != nil {
		return err
	}
	for i := range mappings {
		if err := tx.Model(&mappings[i]).Update("deleted_by_id", "AGENT").Error; err != nil {
			return err
		}
		if err := tx.Delete(&mappings[i]).Error; err != nil {
			return err
		}
	}

	var users []models.User
	if err := tx.Where("group_id = ? AND deleted_at IS NULL", group5.ID).Find(&users).Error; err != nil {
		return err
	}
	for i := range users {
		if err := tx.Model(&users[i]).Updates(map[string]any{
			"deleted_by_id": "AGENT",
			"is_active":     false,
		}).Error; err != nil {
			return err
		}
		if err := tx.Delete(&users[i]).Error; err != nil {
			return err
		}
	}

	if err := tx.Model(&models.Agency{}).Where("group_id = ?", group5.ID).Update("group_id", nil).Error; err != nil {
		return err
	}

	if err := tx.Model(&group5).Updates(map[string]any{
		"is_deleted":    "AGENT",
		"deleted_by_id": "AGENT",
	}).Error; err != nil {
		return err
	}
	return tx.Delete(&group5).Error
}
