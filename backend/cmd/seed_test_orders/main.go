package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"math/big"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

const (
	seedTagValue    = "test-orders-seed"
	seedPDFRelPath  = "uploads/seed-test.pdf"
	defaultMinTotal = 550
)

var pilotRequestTypes = []string{
	"คำขอโอน",
	"คำขอบรรจุกลับเข้ารับราชการ",
	"คำขอแก้ไขวัน เดือน ปี เกิด",
	"คำขอหารือ",
}

var witthayatanaPairs = []struct {
	Position string
	Standing string
	Circular string
}{
	{"ครู", "ชำนาญการ", "ว.9/2564"},
	{"ครู", "ชำนาญการพิเศษ", "ว.9/2564"},
	{"ครู", "เชี่ยวชาญ", "ว.9/2564"},
	{"ผู้บริหารสถานศึกษา", "ชำนาญการพิเศษ", "ว.10/2564"},
	{"ศึกษานิเทศก์", "ชำนาญการพิเศษ", "ว.11/2564"},
	{"ศึกษานิเทศก์", "เชี่ยวชาญ", "ว.11/2564"},
}

var otherSubjects = []string{
	"แจ้งผลการดำเนินการบริหารงานบุคคลตามมติ อ.ก.ค.ศ.",
	"ส่งสำเนาประกาศหลักเกณฑ์การประเมินผลการปฏิบัติงาน",
	"ขอส่งเอกสารประกอบการพิจารณาปรับปรุงตำแหน่ง",
	"รายงานผลการดำเนินการตามหนังสือเวียน สำนักงาน ก.ค.ศ.",
}

func randIntn(n int) int {
	if n <= 1 {
		return 0
	}
	v, err := rand.Int(rand.Reader, big.NewInt(int64(n)))
	if err != nil {
		return 0
	}
	return int(v.Int64())
}

func randomHexToken(nBytes int) string {
	b := make([]byte, nBytes)
	if _, err := rand.Read(b); err != nil {
		return uuid.NewString()
	}
	return hex.EncodeToString(b)
}

func ensureSeedPDF(srcPath string) (int64, error) {
	if err := os.MkdirAll(filepath.Dir(seedPDFRelPath), 0o755); err != nil {
		return 0, err
	}
	if info, err := os.Stat(seedPDFRelPath); err == nil && info.Size() > 0 {
		return info.Size(), nil
	}
	src, err := os.Open(srcPath)
	if err != nil {
		return 0, fmt.Errorf("open source pdf %s: %w", srcPath, err)
	}
	defer src.Close()

	tmpPath := seedPDFRelPath + ".tmp"
	dst, err := os.Create(tmpPath)
	if err != nil {
		return 0, fmt.Errorf("create temp pdf %s: %w", tmpPath, err)
	}
	written, err := io.Copy(dst, src)
	if closeErr := dst.Close(); closeErr != nil && err == nil {
		err = closeErr
	}
	if err != nil {
		_ = os.Remove(tmpPath)
		return 0, fmt.Errorf("copy pdf: %w", err)
	}
	if err := os.Rename(tmpPath, seedPDFRelPath); err != nil {
		_ = os.Remove(tmpPath)
		return 0, fmt.Errorf("rename pdf: %w", err)
	}
	return written, nil
}

func cleanSeededOrders() (int64, error) {
	var orderIDs []string
	if err := db.DB.Model(&models.Order{}).
		Where("deleted_at IS NULL AND data::text LIKE ?", "%"+seedTagValue+"%").
		Pluck("id", &orderIDs).Error; err != nil {
		return 0, err
	}
	if len(orderIDs) == 0 {
		return 0, nil
	}

	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.FileUpload{}).
			Where("order_id IN ? AND deleted_at IS NULL", orderIDs).
			Update("deleted_by_id", "SYSTEM").Error; err != nil {
			return err
		}
		if err := tx.Where("order_id IN ? AND deleted_at IS NULL", orderIDs).
			Delete(&models.FileUpload{}).Error; err != nil {
			return err
		}
		if err := tx.Model(&models.Order{}).
			Where("id IN ? AND deleted_at IS NULL", orderIDs).
			Update("deleted_by_id", "SYSTEM").Error; err != nil {
			return err
		}
		return tx.Where("id IN ? AND deleted_at IS NULL", orderIDs).
			Delete(&models.Order{}).Error
	})
	if err != nil {
		return 0, err
	}
	return int64(len(orderIDs)), nil
}

func main() {
	mode := flag.String("mode", "seed", "Operation mode: seed, clean, or reset")
	pdfPath := flag.String("pdf", "/app/test.pdf", "Path to test.pdf")
	minOrders := flag.Int("min-orders", defaultMinTotal, "Minimum total seeded orders")
	flag.Parse()

	config.Load()
	db.Connect()

	switch strings.ToLower(strings.TrimSpace(*mode)) {
	case "clean":
		n, err := cleanSeededOrders()
		if err != nil {
			log.Fatalf("clean failed: %v", err)
		}
		log.Printf("Cleaned %d seeded test order(s)", n)
		return
	case "reset":
		n, err := cleanSeededOrders()
		if err != nil {
			log.Fatalf("clean during reset failed: %v", err)
		}
		log.Printf("Cleaned %d seeded test order(s); seeding fresh batch...", n)
	case "seed":
		var existing int64
		if err := db.DB.Model(&models.Order{}).
			Where("deleted_at IS NULL AND data::text LIKE ?", "%"+seedTagValue+"%").
			Count(&existing).Error; err != nil {
			log.Fatalf("check existing seeded orders failed: %v", err)
		}
		if existing > 0 {
			log.Printf("Already found %d active seeded order(s); skipping (use -mode=reset to regenerate)", existing)
			return
		}
	default:
		log.Fatalf("unknown mode %q (expected seed, clean, or reset)", *mode)
	}

	pdfSize, err := ensureSeedPDF(*pdfPath)
	if err != nil {
		log.Fatalf("prepare seed PDF failed: %v", err)
	}

	var agencies []models.Agency
	if err := db.DB.Where("deleted_at IS NULL").Order("affiliation_code ASC, unit_name ASC").Find(&agencies).Error; err != nil {
		log.Fatalf("load agencies failed: %v", err)
	}
	if len(agencies) == 0 {
		log.Fatal("no active agencies found")
	}

	var orderTypes []models.OrderType
	if err := db.DB.Where("deleted_at IS NULL").Order("type_name ASC").Find(&orderTypes).Error; err != nil {
		log.Fatalf("load order_types failed: %v", err)
	}
	if len(orderTypes) == 0 {
		log.Fatal("no active order_types found")
	}

	// Map agencyId -> one active AGENCY user id if available, otherwise fallback to a seeded/system creator id.
	var agencyUsers []models.User
	_ = db.DB.Where("deleted_at IS NULL AND role = ? AND agency_id IS NOT NULL", models.RoleAgency).Find(&agencyUsers).Error
	userByAgency := make(map[string]string, len(agencyUsers))
	for _, u := range agencyUsers {
		if u.AgencyID != nil && *u.AgencyID != "" {
			userByAgency[*u.AgencyID] = u.ID
		}
	}
	var fallbackUser models.User
	_ = db.DB.Where("deleted_at IS NULL").Order("created_at ASC").First(&fallbackUser).Error
	fallbackUserID := fallbackUser.ID
	if fallbackUserID == "" {
		fallbackUserID = "SYSTEM"
	}

	// Calculate how many orders per agency so every agency gets at least 1 dispatch letter
	// and total orders >= minOrders (> 500).
	categories := []models.DocumentCategory{
		models.DocCategoryOrder,
		models.DocCategoryRequest,
		models.DocCategoryOther,
	}

	createdCount := 0
	batchCount := 0
	now := time.Now()
	beYear := (now.Year() + 543) % 100
	beYearFull := fmt.Sprintf("%d", now.Year()+543)

	// Pass 1 ensures every active agency gets 1 dispatch letter (1-3 items).
	// Extra passes top up until createdCount >= *minOrders.
	pass := 0
	for createdCount < *minOrders {
		pass++
		for _, agency := range agencies {
			if pass > 1 && createdCount >= *minOrders {
				break
			}

			// 1 dispatch letter = 1 documentCategory + 1 orderType + 1..3 items
			cat := categories[randIntn(len(categories))]
			var docLabel string
			var orderTypeName string
			var orderTypeID *string
			switch cat {
			case models.DocCategoryOrder:
				docLabel = "คำสั่ง"
				ot := orderTypes[randIntn(len(orderTypes))]
				orderTypeName = ot.TypeName
				idCopy := ot.ID
				orderTypeID = &idCopy
			case models.DocCategoryRequest:
				docLabel = "คำขอฯ"
				orderTypeName = pilotRequestTypes[randIntn(len(pilotRequestTypes))]
			default:
				docLabel = "อื่น ๆ"
				orderTypeName = "อื่น ๆ"
			}

			itemsInBatch := 1 + randIntn(3)
			batchID := uuid.NewString()
			bookNoMoe := fmt.Sprintf("ศธ %04d/%04d", 400+randIntn(500), 1000+randIntn(8999))
			dateMoeTime := now.AddDate(0, 0, -randIntn(14))
			dateMoeStr := dateMoeTime.Format("2006-01-02")

			creatorID := userByAgency[agency.ID]
			if creatorID == "" {
				creatorID = fallbackUserID
			}

			batchCount++
			for itemIdx := 0; itemIdx < itemsInBatch; itemIdx++ {
				orderDateTime := dateMoeTime.AddDate(0, 0, -randIntn(7))
				orderDateStr := orderDateTime.Format("2006-01-02")
				orderNo := fmt.Sprintf("%d/%s", 100+randIntn(8900), beYearFull)
				personCount := 1 + randIntn(15)

				var subject string
				var criteriaCircular string
				var witthayatanaJSON string
				var positionTitle string
				var academicStanding string
				var witthayatanaItems []map[string]any

				switch cat {
				case models.DocCategoryOrder:
					if orderTypeName == "วิทยฐานะ" {
						wp := witthayatanaPairs[randIntn(len(witthayatanaPairs))]
						positionTitle = wp.Position
						academicStanding = wp.Standing
						criteriaCircular = wp.Circular
						subject = fmt.Sprintf("ให้ข้าราชการครูและบุคลากรทางการศึกษาเลื่อนเป็นวิทยฐานะ%s%s (%s)", wp.Position, wp.Standing, agency.ShortName)
						witthayatanaItems = []map[string]any{
							{
								"personCount":      personCount,
								"positionTitle":    wp.Position,
								"academicStanding": wp.Standing,
								"criteriaCircular": wp.Circular,
							},
						}
						if b, err := json.Marshal(witthayatanaItems); err == nil {
							witthayatanaJSON = string(b)
						}
					} else {
						subject = fmt.Sprintf("คำสั่งเรื่อง%s (%s)", orderTypeName, agency.ShortName)
					}
				case models.DocCategoryRequest:
					subject = fmt.Sprintf("%s ข้าราชการครูและบุคลากรทางการศึกษา (%s)", orderTypeName, agency.ShortName)
				default:
					subject = fmt.Sprintf("%s (%s)", otherSubjects[randIntn(len(otherSubjects))], agency.ShortName)
				}

				dataMap := map[string]any{
					"seedTag":               seedTagValue,
					"batchId":               batchID,
					"bookNoMoe":             bookNoMoe,
					"dateMoe":               dateMoeStr,
					"orderNo":               orderNo,
					"orderDate":             orderDateStr,
					"orderType":             orderTypeName,
					"orderYear":             beYearFull,
					"personCount":           personCount,
					"documentCategory":      string(cat),
					"documentCategoryLabel": docLabel,
					"bookNoOtepc":           "",
					"dateOtepc":             "",
					"bookNoMission":         "",
					"dateMission":           "",
					"auditNotes":            "",
					"attachedItems":         []any{},
				}
				if positionTitle != "" {
					dataMap["positionTitle"] = positionTitle
					dataMap["academicStanding"] = academicStanding
					dataMap["criteriaCircular"] = criteriaCircular
					dataMap["witthayatanaItems"] = witthayatanaItems
				}
				dataBytes, err := json.Marshal(dataMap)
				if err != nil {
					log.Fatalf("marshal data json failed: %v", err)
				}

				fileToken := randomHexToken(24)
				docLetter := models.OrderCodeCategoryLetter(cat)

				if err := db.DB.Transaction(func(tx *gorm.DB) error {
					var count int64
					if err := tx.Unscoped().Model(&models.Order{}).Where("unit_id = ?", agency.ID).Count(&count).Error; err != nil {
						return err
					}
					seq := count + 1
					var orderCode string
					for {
						orderCode = fmt.Sprintf("oCMD-%s-%02d-%s-%04d", docLetter, beYear, agency.AffiliationCode, seq)
						var exists int64
						if err := tx.Unscoped().Model(&models.Order{}).Where("order_code = ?", orderCode).Count(&exists).Error; err != nil {
							return err
						}
						if exists == 0 {
							break
						}
						seq++
					}

					orderDateCopy := orderDateTime
					batchIDCopy := batchID
					creatorCopy := creatorID
					fileTokenCopy := fileToken
					order := models.Order{
						BatchID:             &batchIDCopy,
						UnitID:              agency.ID,
						OrderCode:           orderCode,
						DocumentCategory:    cat,
						OrderNo:             orderNo,
						OrderDate:           &orderDateCopy,
						Subject:             subject,
						Affiliation:         agency.ParentAffiliation,
						OrderType:           orderTypeName,
						OrderTypeID:         orderTypeID,
						CriteriaCircular:    criteriaCircular,
						PersonCount:         personCount,
						Status:              models.StatusDraft,
						Data:                string(dataBytes),
						WitthayatanaDetails: witthayatanaJSON,
						MainFileToken:       &fileTokenCopy,
						CreatedByID:         &creatorCopy,
						GroupID:             agency.GroupID,
					}
					if err := tx.Create(&order).Error; err != nil {
						return err
					}
					fileRow := models.FileUpload{
						Token:        fileToken,
						UploadedBy:   creatorID,
						OriginalName: "test.pdf",
						StoragePath:  seedPDFRelPath,
						Ext:          ".pdf",
						SizeBytes:    pdfSize,
						OrderID:      &order.ID,
						Status:       "LINKED",
					}
					if err := tx.Create(&fileRow).Error; err != nil {
						return err
					}
					return tx.Create(&models.StatusHistory{
						OrderID:   order.ID,
						ToStatus:  models.StatusDraft,
						ChangedBy: creatorID,
					}).Error
				}); err != nil {
					log.Fatalf("create seeded order for agency %s failed: %v", agency.ShortName, err)
				}
				createdCount++
			}
		}
	}

	log.Printf("Seeded %d orders across %d dispatch letters (%d agencies, passes=%d)", createdCount, batchCount, len(agencies), pass)
}
