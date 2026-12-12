package migrations

import (
	"math/rand"
	"time"

	"github.com/google/uuid"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
)

// SeedAgencies creates sample agencies for demonstration
func SeedAgencies() error {
	// Check if already seeded
	var count int64
	db.DB.Model(&models.Agency{}).Where("deleted_at IS NULL").Count(&count)
	if count > 0 {
		return nil // Already has data
	}

	// All agencies that have A.K.K.S.
	agencies := []models.Agency{
		// สำนักงานเขตพื้นที่การศึกษาประถมศึกษา (30 เขต - สุ่มกลุ่ม 1-4)
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษากรุงเทพมหานคร", AffiliationCode: "SP-001", ShortName: "สพป. กทม."},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาเชียงใหม่ เขต 1", AffiliationCode: "SP-002", ShortName: "สพป. เชียงใหม่ 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาเชียงใหม่ เขต 2", AffiliationCode: "SP-003", ShortName: "สพป. เชียงใหม่ 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาเชียงใหม่ เขต 3", AffiliationCode: "SP-004", ShortName: "สพป. เชียงใหม่ 3"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาเชียงราย เขต 1", AffiliationCode: "SP-005", ShortName: "สพป. เชียงราย 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาเชียงราย เขต 2", AffiliationCode: "SP-006", ShortName: "สพป. เชียงราย 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาภูเก็ต", AffiliationCode: "SP-007", ShortName: "สพป. ภูเก็ต"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาขอนแก่น เขต 1", AffiliationCode: "SP-008", ShortName: "สพป. ขอนแก่น 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาขอนแก่น เขต 2", AffiliationCode: "SP-009", ShortName: "สพป. ขอนแก่น 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครราชสีมา เขต 1", AffiliationCode: "SP-010", ShortName: "สพป. นครราชสีมา 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครราชสีมา เขต 2", AffiliationCode: "SP-011", ShortName: "สพป. นครราชสีมา 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครราชสีมา เขต 3", AffiliationCode: "SP-012", ShortName: "สพป. นครราชสีมา 3"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครราชสีมา เขต 4", AffiliationCode: "SP-013", ShortName: "สพป. นครราชสีมา 4"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาอุบลราชธานี เขต 1", AffiliationCode: "SP-014", ShortName: "สพป. อุบลราชธานี 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาอุบลราชธานี เขต 2", AffiliationCode: "SP-015", ShortName: "สพป. อุบลราชธานี 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสุราษฎร์ธานี เขต 1", AffiliationCode: "SP-016", ShortName: "สพป. สุราษฎร์ธานี 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสุราษฎร์ธานี เขต 2", AffiliationCode: "SP-017", ShortName: "สพป. สุราษฎร์ธานี 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสงขลา เขต 1", AffiliationCode: "SP-018", ShortName: "สพป. สงขลา 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสงขลา เขต 2", AffiliationCode: "SP-019", ShortName: "สพป. สงขลา 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาชลบุรี", AffiliationCode: "SP-020", ShortName: "สพป. ชลบุรี"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาระยอง", AffiliationCode: "SP-021", ShortName: "สพป. ระยอง"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาพิษณุโลก เขต 1", AffiliationCode: "SP-022", ShortName: "สพป. พิษณุโลก 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาพิษณุโลก เขต 2", AffiliationCode: "SP-023", ShortName: "สพป. พิษณุโลก 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาอุดรธานี เขต 1", AffiliationCode: "SP-024", ShortName: "สพป. อุดรธานี 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาอุดรธานี เขต 2", AffiliationCode: "SP-025", ShortName: "สพป. อุดรธานี 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาลำปาง", AffiliationCode: "SP-026", ShortName: "สพป. ลำปาง"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครศรีธรรมราช เขต 1", AffiliationCode: "SP-027", ShortName: "สพป. นครศรีธรรมราช 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครศรีธรรมราช เขต 2", AffiliationCode: "SP-028", ShortName: "สพป. นครศรีธรรมราช 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาสุรินทร์", AffiliationCode: "SP-029", ShortName: "สพป. สุรินทร์"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษาประถมศึกษาบุรีรัมย์", AffiliationCode: "SP-030", ShortName: "สพป. บุรีรัมย์"},

		// สำนักงานเขตพื้นที่การศึกษามัธยมศึกษา (10 เขต - สุ่มกลุ่ม 1-4)
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษากรุงเทพมหานคร เขต 1", AffiliationCode: "SM-001", ShortName: "สพม. กทม. 1"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษากรุงเทพมหานคร เขต 2", AffiliationCode: "SM-002", ShortName: "สพม. กทม. 2"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษานครปฐม", AffiliationCode: "SM-003", ShortName: "สพม. นครปฐม"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาเชียงใหม่", AffiliationCode: "SM-004", ShortName: "สพม. เชียงใหม่"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษานครราชสีมา", AffiliationCode: "SM-005", ShortName: "สพม. นครราชสีมา"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาขอนแก่น", AffiliationCode: "SM-006", ShortName: "สพม. ขอนแก่น"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาอุบลราชธานี", AffiliationCode: "SM-007", ShortName: "สพม. อุบลราชธานี"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาสุราษฎร์ธานี", AffiliationCode: "SM-008", ShortName: "สพม. สุราษฎร์ธานี"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาสงขลา", AffiliationCode: "SM-009", ShortName: "สพม. สงขลา"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาภูเก็ต", AffiliationCode: "SM-010", ShortName: "สพม. ภูเก็ต"},

		// ส่วนราชการ (4 แห่ง - สุ่มกลุ่ม 1-4)
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "กรมส่งเสริมการเรียนรู้", AffiliationCode: "GOV-001", ShortName: "กรมส่งเสริมฯ"},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานคณะกรรมการการอาชีวศึกษา", AffiliationCode: "GOV-002", ShortName: "สอศ."},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักงานบริหารการศึกษาพิเศษ", AffiliationCode: "GOV-003", ShortName: "สพศ."},
		{BaseUUID: models.BaseUUID{ID: uuid.New().String()}, UnitName: "สำนักบริหารงานคณะกรรมการส่งเสริมการศึกษาเอกชน", AffiliationCode: "GOV-004", ShortName: "สช."},
	}

	// Get groups
	var groups []models.Group
	if err := db.DB.Where("deleted_at IS NULL").Order("group_name ASC").Find(&groups).Error; err != nil {
		return err
	}

	if len(groups) == 0 {
		// Create default groups if not exist
		groupNames := []string{"กลุ่มงานที่ 1", "กลุ่มงานที่ 2", "กลุ่มงานที่ 3", "กลุ่มงานที่ 4"}
		for _, name := range groupNames {
			g := models.Group{
				BaseUUID:    models.BaseUUID{ID: uuid.New().String()},
				GroupName:   name,
				Description: "กลุ่มงานกำกับติดตามการบริหารงานบุคคล",
			}
			db.DB.Create(&g)
			groups = append(groups, g)
		}
	}

	// Randomize agencies before assigning to groups
	rand.Seed(time.Now().UnixNano())
	rand.Shuffle(len(agencies), func(i, j int) {
		agencies[i], agencies[j] = agencies[j], agencies[i]
	})

	// Assign agencies to groups evenly (round-robin)
	for idx, agency := range agencies {
		if len(groups) > 0 {
			groupIdx := idx % len(groups)
			agency.GroupID = &groups[groupIdx].ID
		}
		db.DB.Create(&agency)
	}

	return nil
}
