package db

import (
	"log"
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
		// SetMaxOpenConns sets the maximum number of open connections to the database.
		sqlDB.SetMaxOpenConns(100)
		// SetMaxIdleConns sets the maximum number of connections in the idle connection pool.
		sqlDB.SetMaxIdleConns(10)
		// SetConnMaxLifetime sets the maximum amount of time a connection may be reused.
		sqlDB.SetConnMaxLifetime(time.Hour)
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
