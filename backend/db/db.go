package db

import (
	"encoding/json"
	"fmt"
	"log"
	"regexp"
	"strconv"
	"time"

	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

func Connect() {
	logLevel := logger.Silent
	if config.C.Env == "development" {
		logLevel = logger.Info
	}

	var err error
	DB, err = gorm.Open(postgres.Open(config.C.DatabaseURL), &gorm.Config{
		Logger: logger.Default.LogMode(logLevel),
	})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	// Enable uuid-ossp extension
	DB.Exec("CREATE EXTENSION IF NOT EXISTS \"pgcrypto\"")

	// ── Connection Pooling Configuration ──
	sqlDB, err := DB.DB()
	if err == nil {
		maxOpen := config.C.DBMaxOpenConns
		if maxOpen <= 0 {
			maxOpen = 50
		}
		maxIdle := config.C.DBMaxIdleConns
		if maxIdle <= 0 {
			maxIdle = 25
		}
		if maxIdle > maxOpen {
			maxIdle = maxOpen
		}
		lifetime := time.Duration(config.C.DBConnMaxLifetimeMin) * time.Minute
		if lifetime <= 0 {
			lifetime = time.Hour
		}
		idleTime := time.Duration(config.C.DBConnMaxIdleTimeMin) * time.Minute
		if idleTime <= 0 {
			idleTime = 15 * time.Minute
		}
		sqlDB.SetMaxOpenConns(maxOpen)
		sqlDB.SetMaxIdleConns(maxIdle)
		sqlDB.SetConnMaxLifetime(lifetime)
		sqlDB.SetConnMaxIdleTime(idleTime)
		log.Printf("DB Pool configured: maxOpen=%d maxIdle=%d lifetime=%s idleTime=%s", maxOpen, maxIdle, lifetime, idleTime)
	}

	if err := DB.AutoMigrate(
		&models.Group{},
		&models.User{},
		&models.Agency{},
		&models.Order{},
		&models.FileLog{},
		&models.StatusHistory{},
		&models.Log{},
		&models.RoleGroup{},
		&models.MenuSetting{},
		&models.APIClient{},
		&models.Setting{},
		&models.Annotation{},
		&models.PushSubscription{},
		&models.DocumentTemplate{},
		&models.OrderNote{},
		&models.StaffAgency{},
		&models.PersonnelPosition{},
		&models.AcademicStanding{},
		&models.PositionStanding{},
		&models.OrderSubjectItem{},
		&models.Notification{},
		&models.OrderInfoRequest{},
		&models.FileUpload{},
		&models.OrderDraft{},
		&models.DocumentCategoryItem{},
	); err != nil {
		log.Fatalf("AutoMigrate failed: %v", err)
	}

	if err := DB.Exec(`UPDATE groups SET assignment_mode = 'AUTO_STAFF' WHERE (assignment_mode IS NULL OR assignment_mode = '') AND deleted_at IS NULL;`).Error; err != nil {
		log.Printf("Warning: failed to backfill groups.assignment_mode default: %v", err)
	}
	if err := DB.Exec(`UPDATE groups SET assignment_mode = 'HEAD_ASSIGN' WHERE group_name LIKE '%กลุ่มงานที่ 3%' AND deleted_at IS NULL;`).Error; err != nil {
		log.Printf("Warning: failed to set Group 3 HEAD_ASSIGN mode: %v", err)
	}

	if err := DB.Exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_agency_active ON staff_agencies (user_id, agency_id) WHERE deleted_at IS NULL;`).Error; err != nil {
		log.Printf("Warning: failed to create idx_staff_agency_active: %v", err)
	}
	if err := DB.Exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_position_standing_active ON position_standings (position_id, standing_id) WHERE deleted_at IS NULL;`).Error; err != nil {
		log.Printf("Warning: failed to create idx_position_standing_active: %v", err)
	}
	if err := DB.Exec(`UPDATE file_uploads SET status = 'STAGED' WHERE (status IS NULL OR status = '') AND deleted_at IS NULL;`).Error; err != nil {
		log.Printf("Warning: failed to backfill file_uploads.status: %v", err)
	}
	if err := DB.Exec(`UPDATE users SET extra_roles = '[]'::jsonb WHERE extra_roles IS NULL;`).Error; err != nil {
		log.Printf("Warning: failed to backfill users.extra_roles: %v", err)
	}
	migrateClerkDualStaffRole(DB)
	if err := DB.Exec(`ALTER TABLE order_drafts ALTER COLUMN unit_id DROP NOT NULL;`).Error; err != nil {
		log.Printf("Warning: failed to drop NOT NULL on order_drafts.unit_id: %v", err)
	}
	if err := DB.Exec(`UPDATE order_drafts SET owner_scope = 'AGENCY' WHERE owner_scope IS NULL OR owner_scope = '';`).Error; err != nil {
		log.Printf("Warning: failed to backfill order_drafts.owner_scope: %v", err)
	}
	if err := DB.Exec(`ALTER TABLE orders ALTER COLUMN document_category TYPE varchar(64);`).Error; err != nil {
		log.Printf("Warning: failed to widen orders.document_category: %v", err)
	}
	if err := DB.Exec(`ALTER TABLE order_drafts ALTER COLUMN document_category TYPE varchar(64);`).Error; err != nil {
		log.Printf("Warning: failed to widen order_drafts.document_category: %v", err)
	}
	migrateLegacyAgencyDrafts(DB)
	migrateOrderCodesToPolicy(DB)
	seedDocumentCategories(DB)

	if err := SeedMockData(); err != nil {
		log.Fatalf("Mock data seed failed: %v", err)
	}

	initRealtimeTriggers()

	log.Println("Database connected and migrated")
}

func initRealtimeTriggers() {
	// 1. Create the Notification Function
	DB.Exec(`
		CREATE OR REPLACE FUNCTION notify_table_change() RETURNS trigger AS $$
		DECLARE
			payload JSON;
		BEGIN
			payload = json_build_object(
				'table', TG_TABLE_NAME,
				'action', TG_OP,
				'data', row_to_json(NEW)
			);
			PERFORM pg_notify('table_change', payload::text);
			RETURN NEW;
		END;
		$$ LANGUAGE plpgsql;
	`)

	// 2. Create Triggers for key tables
	DB.Exec("DROP TRIGGER IF EXISTS orders_realtime_trigger ON orders")
	DB.Exec(`
		CREATE TRIGGER orders_realtime_trigger
		AFTER INSERT OR UPDATE ON orders
		FOR EACH ROW EXECUTE FUNCTION notify_table_change()
	`)

	DB.Exec("DROP TRIGGER IF EXISTS history_realtime_trigger ON status_histories")
	DB.Exec(`
		CREATE TRIGGER history_realtime_trigger
		AFTER INSERT ON status_histories
		FOR EACH ROW EXECUTE FUNCTION notify_table_change()
	`)

	log.Println("⚡ PostgreSQL Real-time Triggers initialized")
}

func migrateLegacyAgencyDrafts(database *gorm.DB) {
	var legacy []models.Order
	if err := database.Where("status = ? AND deleted_at IS NULL", "AGENCY_DRAFT").Find(&legacy).Error; err != nil || len(legacy) == 0 {
		return
	}

	type legacyDataSchema struct {
		BookNoMoe        string `json:"bookNoMoe"`
		DateMoe          string `json:"dateMoe"`
		OrderNo          string `json:"orderNo"`
		OrderDate        string `json:"orderDate"`
		PositionTitle    string `json:"positionTitle"`
		AcademicStanding string `json:"academicStanding"`
		PersonCount      int    `json:"personCount"`
	}

	for i := range legacy {
		order := legacy[i]
		var parsed legacyDataSchema
		if order.Data != "" {
			_ = json.Unmarshal([]byte(order.Data), &parsed)
		}

		orderNo := order.OrderNo
		if orderNo == "" {
			orderNo = parsed.OrderNo
		}
		orderDate := parsed.OrderDate
		if order.OrderDate != nil {
			orderDate = order.OrderDate.Format("2006-01-02")
		}
		mainFileToken := ""
		if order.MainFileToken != nil {
			mainFileToken = *order.MainFileToken
		}
		attachmentTokens := order.AttachmentTokens
		if attachmentTokens == nil {
			attachmentTokens = []string{}
		}
		orderTypeID := ""
		if order.OrderTypeID != nil {
			orderTypeID = *order.OrderTypeID
		}
		personCount := order.PersonCount
		if personCount < 1 {
			personCount = parsed.PersonCount
		}
		if personCount < 1 {
			personCount = 1
		}
		createdByID := "SYSTEM"
		if order.CreatedByID != nil && *order.CreatedByID != "" {
			createdByID = *order.CreatedByID
		}
		subject := order.Subject
		if subject == "(ฉบับร่าง)" {
			subject = ""
		}

		payloadObj := map[string]any{
			"documentCategory": string(order.DocumentCategory),
			"orderTypeId":      orderTypeID,
			"orderType":        order.OrderType,
			"bookNoMoe":        parsed.BookNoMoe,
			"dateMoe":          parsed.DateMoe,
			"subject":          subject,
			"clerkOrderSets": []map[string]any{
				{
					"localId":          "set-migrated",
					"orderNo":          orderNo,
					"orderDate":        orderDate,
					"positionTitle":    parsed.PositionTitle,
					"academicStanding": parsed.AcademicStanding,
					"personCount":      strconv.Itoa(personCount),
					"subject":          subject,
					"mainFileToken":    mainFileToken,
					"attachmentTokens": attachmentTokens,
				},
			},
		}
		payloadBytes, err := json.Marshal(payloadObj)
		if err != nil {
			log.Printf("Warning: failed to marshal legacy draft %s: %v", order.ID, err)
			continue
		}

		unitID := order.UnitID
		draft := models.OrderDraft{
			OwnerScope:       "AGENCY",
			UnitID:           &unitID,
			CreatedByID:      createdByID,
			UpdatedByID:      createdByID,
			DocumentCategory: string(order.DocumentCategory),
			OrderType:        order.OrderType,
			BookNoMoe:        parsed.BookNoMoe,
			DateMoe:          parsed.DateMoe,
			SummarySubject:   subject,
			SetCount:         1,
			TotalPersons:     personCount,
			Payload:          string(payloadBytes),
		}

		if err := database.Transaction(func(tx *gorm.DB) error {
			if err := tx.Create(&draft).Error; err != nil {
				return err
			}
			if err := tx.Model(&order).Update("deleted_by_id", "SYSTEM").Error; err != nil {
				return err
			}
			return tx.Delete(&order).Error
		}); err != nil {
			log.Printf("Warning: failed to migrate legacy AGENCY_DRAFT order %s: %v", order.ID, err)
		} else {
			log.Printf("Migrated legacy AGENCY_DRAFT order %s -> order_drafts %s", order.ID, draft.ID)
		}
	}
}

func seedDocumentCategories(database *gorm.DB) {
	defaults := []models.DocumentCategoryItem{
		{
			Code:        "ORDER",
			Name:        "คำสั่ง",
			Description: "คำสั่งการบริหารงานบุคคลทุกประเภท",
			SortOrder:   1,
			IsActive:    true,
		},
		{
			Code:        "REQUEST",
			Name:        "คำขอฯ",
			Description: "คำขอโอน, บรรจุกลับ, แก้ไขวันเดือนปีเกิด, คำขอหารือ",
			SortOrder:   2,
			IsActive:    true,
		},
		{
			Code:        "MEETING_MINUTES",
			Name:        "รายงานการประชุม",
			Description: "อ.ก.ค.ศ. เขตพื้นที่การศึกษา / ศธจ. / ส่วนราชการ / หน่วยงานการศึกษา",
			SortOrder:   3,
			IsActive:    true,
		},
		{
			Code:        "OTHER",
			Name:        "อื่น ๆ",
			Description: "หนังสือราชการหรือเอกสารอื่น ๆ ที่เกี่ยวข้อง",
			SortOrder:   4,
			IsActive:    true,
		},
	}

	for _, item := range defaults {
		var count int64
		if err := database.Unscoped().Model(&models.DocumentCategoryItem{}).Where("code = ?", item.Code).Count(&count).Error; err != nil {
			log.Printf("Warning: failed to check document category %s: %v", item.Code, err)
			continue
		}
		if count == 0 {
			if err := database.Create(&item).Error; err != nil {
				log.Printf("Warning: failed to seed document category %s: %v", item.Code, err)
			}
		}
	}
}

var legacyOrderCodeSeqRe = regexp.MustCompile(`-(\d{4})-\d{2}$`)

// migrateOrderCodesToPolicy backfills existing orders whose order_code does not
// yet follow the oCMD-{C|R|E|A}-{YY}-{affiliationCode}-{seq} policy.
func migrateOrderCodesToPolicy(database *gorm.DB) {
	var legacyOrders []models.Order
	if err := database.Unscoped().
		Preload("Unit").
		Where("order_code NOT LIKE ?", "oCMD-%").
		Order("created_at ASC, id ASC").
		Find(&legacyOrders).Error; err != nil {
		log.Printf("Warning: failed to query legacy order codes: %v", err)
		return
	}
	if len(legacyOrders) == 0 {
		return
	}

	nextSeqByUnit := make(map[string]int64)
	updated := 0

	if err := database.Transaction(func(tx *gorm.DB) error {
		for _, order := range legacyOrders {
			affiliationCode := order.Unit.AffiliationCode
			if affiliationCode == "" {
				affiliationCode = order.Affiliation
			}
			if affiliationCode == "" {
				affiliationCode = "UNK"
			}

			codeYear := time.Now().Year()
			if order.OrderDate != nil {
				codeYear = order.OrderDate.Year()
			} else {
				var dataDates struct {
					DateMission string `json:"dateMission"`
				}
				if order.Data != "" && json.Unmarshal([]byte(order.Data), &dataDates) == nil && dataDates.DateMission != "" {
					if parsedDate, err := time.Parse("2006-01-02", dataDates.DateMission); err == nil {
						codeYear = parsedDate.Year()
					}
				} else if !order.CreatedAt.IsZero() {
					codeYear = order.CreatedAt.Year()
				}
			}

			seq := nextSeqByUnit[order.UnitID] + 1
			if m := legacyOrderCodeSeqRe.FindStringSubmatch(order.OrderCode); len(m) == 2 {
				if parsed, err := strconv.ParseInt(m[1], 10, 64); err == nil && parsed > 0 {
					seq = parsed
				}
			}

			docLetter := models.OrderCodeCategoryLetter(order.DocumentCategory)
			beYear := (codeYear + 543) % 100
			var newCode string
			for {
				newCode = fmt.Sprintf("oCMD-%s-%02d-%s-%04d", docLetter, beYear, affiliationCode, seq)
				var exists int64
				if err := tx.Unscoped().Model(&models.Order{}).
					Where("order_code = ? AND id <> ?", newCode, order.ID).
					Count(&exists).Error; err != nil {
					return err
				}
				if exists == 0 {
					break
				}
				seq++
			}

			if seq > nextSeqByUnit[order.UnitID] {
				nextSeqByUnit[order.UnitID] = seq
			}

			if err := tx.Unscoped().Model(&models.Order{}).
				Where("id = ?", order.ID).
				Update("order_code", newCode).Error; err != nil {
				return err
			}
			updated++
		}
		return nil
	}); err != nil {
		log.Printf("Warning: failed to migrate legacy order codes: %v", err)
		return
	}

	log.Printf("Migrated %d legacy order_code(s) to oCMD policy format", updated)
}

func migrateClerkDualStaffRole(db *gorm.DB) {
	const flagKey = "migration_clerk_dual_staff_v1"
	var flag models.Setting
	if err := db.Where("key = ?", flagKey).First(&flag).Error; err == nil && flag.Value == "done" {
		return
	}

	res := db.Exec(`
		UPDATE users
		SET extra_roles = '["STAFF"]'::jsonb
		WHERE role = ? AND is_active = true AND deleted_at IS NULL
		  AND (extra_roles IS NULL OR extra_roles = '[]'::jsonb)
	`, models.RoleClerk)
	if res.Error != nil {
		log.Printf("Warning: failed to backfill STAFF extra_role for CLERK users: %v", res.Error)
		return
	}

	if err := db.Save(&models.Setting{Key: flagKey, Value: "done"}).Error; err != nil {
		log.Printf("Warning: failed to persist %s flag: %v", flagKey, err)
	}
	log.Printf("Migrated %d active CLERK user(s) to dual CLERK+STAFF roles", res.RowsAffected)
}
