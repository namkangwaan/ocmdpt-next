package db

import (
	cryptorand "crypto/rand"
	"encoding/csv"
	"encoding/hex"
	"fmt"
	"math/big"
	"os"
	"strings"

	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
	"gorm.io/gorm"
)

// spmLegacyToCanonical maps the 32 legacy single-province "สพม. <space>..." rows
// to their official 62 merged สพม. short_name equivalents.
var spmLegacyToCanonical = map[string]string{
	"สพม. กระบี่":          "สพม.ตรัง กระบี่",
	"สพม. กรุงเทพมหานคร":  "สพม.กรุงเทพมหานคร เขต 1",
	"สพม. จันทบุรี":         "สพม.จันทบุรี ตราด",
	"สพม. ชลบุรี":          "สพม.ชลบุรี ระยอง",
	"สพม. ชัยนาท":         "สพม.อุทัยธานี ชัยนาท",
	"สพม. ชุมพร":          "สพม.สุราษฎร์ธานี ชุมพร",
	"สพม. ตรัง":           "สพม.ตรัง กระบี่",
	"สพม. ตราด":           "สพม.จันทบุรี ตราด",
	"สพม. นครนายก":       "สพม.ปราจีนบุรี นครนายก",
	"สพม. ปราจีนบุรี":       "สพม.ปราจีนบุรี นครนายก",
	"สพม. พังงา":          "สพม.พังงา ภูเก็ต ระนอง",
	"สพม. พิษณุโลก":        "สพม.พิษณุโลก อุตรดิตถ์",
	"สพม. ภูเก็ต":          "สพม.พังงา ภูเก็ต ระนอง",
	"สพม. ยโสธร":          "สพม.ศรีสะเกษ ยโสธร",
	"สพม. ระนอง":          "สพม.พังงา ภูเก็ต ระนอง",
	"สพม. ระยอง":          "สพม.ชลบุรี ระยอง",
	"สพม. ลำปาง":          "สพม.ลำปาง ลำพูน",
	"สพม. ลำพูน":          "สพม.ลำปาง ลำพูน",
	"สพม. ศรีสะเกษ":       "สพม.ศรีสะเกษ ยโสธร",
	"สพม. สงขลา":         "สพม.สงขลา สตูล",
	"สพม. สตูล":           "สพม.สงขลา สตูล",
	"สพม. สมุทรสงคราม":    "สพม.สมุทรสงคราม สมุทรสาคร",
	"สพม. สมุทรสาคร":      "สพม.สมุทรสงคราม สมุทรสาคร",
	"สพม. สิงห์บุรี":         "สพม.สิงห์บุรี อ่างทอง",
	"สพม. สุราษฎร์ธานี":     "สพม.สุราษฎร์ธานี ชุมพร",
	"สพม. หนองบัวลำภู":     "สพม.เลย หนองบัวลำภู",
	"สพม. อำนาจเจริญ":     "สพม.อุบลราชธานี อำนาจเจริญ",
	"สพม. อุตรดิตถ์":        "สพม.พิษณุโลก อุตรดิตถ์",
	"สพม. อุทัยธานี":        "สพม.อุทัยธานี ชัยนาท",
	"สพม. อุบลราชธานี":     "สพม.อุบลราชธานี อำนาจเจริญ",
	"สพม. อ่างทอง":        "สพม.สิงห์บุรี อ่างทอง",
	"สพม. เลย":           "สพม.เลย หนองบัวลำภู",
}

func randomHex(nBytes int) (string, error) {
	b := make([]byte, nBytes)
	if _, err := cryptorand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func randomStrongPassword(length int) (string, error) {
	const (
		uppers  = "ABCDEFGHJKLMNPQRSTUVWXYZ"
		lowers  = "abcdefghijkmnopqrstuvwxyz"
		digits  = "23456789"
		symbols = "!@#$%&*"
		all     = uppers + lowers + digits + symbols
	)
	pick := func(charset string) (byte, error) {
		n, err := cryptorand.Int(cryptorand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			return 0, err
		}
		return charset[n.Int64()], nil
	}

	buf := make([]byte, length)
	required := []string{uppers, lowers, digits, symbols}
	for i, cs := range required {
		ch, err := pick(cs)
		if err != nil {
			return "", err
		}
		buf[i] = ch
	}
	for i := len(required); i < length; i++ {
		ch, err := pick(all)
		if err != nil {
			return "", err
		}
		buf[i] = ch
	}
	// Fisher-Yates shuffle using crypto/rand
	for i := len(buf) - 1; i > 0; i-- {
		jBig, err := cryptorand.Int(cryptorand.Reader, big.NewInt(int64(i+1)))
		if err != nil {
			return "", err
		}
		j := int(jBig.Int64())
		buf[i], buf[j] = buf[j], buf[i]
	}
	return string(buf), nil
}

// seedOtepcAffiliation ensures the internal สำนักงาน ก.ค.ศ. agency exists
// and assigns internal OTEPC staff members without an agency to it.
func seedOtepcAffiliation(tx *gorm.DB) error {
	var otepc models.Agency
	err := tx.Where("affiliation_code = ? AND deleted_at IS NULL", "OTEPC-MAIN").First(&otepc).Error
	if err == gorm.ErrRecordNotFound {
		otepc = models.Agency{
			UnitName:          "สำนักงานคณะกรรมการข้าราชการครูและบุคลากรทางการศึกษา",
			AffiliationCode:   "OTEPC-MAIN",
			ParentAffiliation: "OTEPC",
			ShortName:         "สำนักงาน ก.ค.ศ.",
		}
		if err := tx.Create(&otepc).Error; err != nil {
			return err
		}
	} else if err != nil {
		return err
	}

	return tx.Model(&models.User{}).
		Where("role != ? AND agency_id IS NULL AND deleted_at IS NULL", models.RoleAgency).
		Updates(map[string]any{
			"agency_id":          otepc.ID,
			"affiliation_source": "MANUAL",
		}).Error
}

// cleanupDuplicateSpmAgencies consolidates the 32 legacy "สพม. <space>..." rows
// into the 62 official สพม. regions while preserving staff_agencies and orders.
func cleanupDuplicateSpmAgencies(tx *gorm.DB) error {
	var oldRows []models.Agency
	if err := tx.Where("deleted_at IS NULL AND short_name LIKE ?", "สพม. %").Find(&oldRows).Error; err != nil {
		return err
	}
	if len(oldRows) == 0 {
		return nil
	}

	for _, oldAg := range oldRows {
		targetShort, ok := spmLegacyToCanonical[oldAg.ShortName]
		if ok {
			var targetAg models.Agency
			if err := tx.Where("deleted_at IS NULL AND short_name = ?", targetShort).First(&targetAg).Error; err == nil {
				// Re-point any orders referencing the legacy row
				if err := tx.Model(&models.Order{}).
					Where("unit_id = ?", oldAg.ID).
					Update("unit_id", targetAg.ID).Error; err != nil {
					return err
				}
				// Re-point any users referencing the legacy row
				if err := tx.Model(&models.User{}).
					Where("agency_id = ?", oldAg.ID).
					Update("agency_id", targetAg.ID).Error; err != nil {
					return err
				}
				// Migrate staff_agencies without creating duplicate (user_id, agency_id) pairs
				var oldLinks []models.StaffAgency
				if err := tx.Where("agency_id = ? AND deleted_at IS NULL", oldAg.ID).Find(&oldLinks).Error; err != nil {
					return err
				}
				for _, link := range oldLinks {
					var count int64
					if err := tx.Model(&models.StaffAgency{}).
						Where("user_id = ? AND agency_id = ? AND deleted_at IS NULL", link.UserID, targetAg.ID).
						Count(&count).Error; err != nil {
						return err
					}
					if count == 0 {
						if err := tx.Model(&models.StaffAgency{}).
							Where("id = ?", link.ID).
							Update("agency_id", targetAg.ID).Error; err != nil {
							return err
						}
					} else {
						if err := tx.Model(&models.StaffAgency{}).
							Where("id = ?", link.ID).
							Update("deleted_by_id", "AGENT").Error; err != nil {
							return err
						}
						if err := tx.Delete(&models.StaffAgency{}, "id = ?", link.ID).Error; err != nil {
							return err
						}
					}
				}
			}
		}

		if err := tx.Model(&models.Agency{}).
			Where("id = ?", oldAg.ID).
			Update("deleted_by_id", "AGENT").Error; err != nil {
			return err
		}
		if err := tx.Delete(&models.Agency{}, "id = ?", oldAg.ID).Error; err != nil {
			return err
		}
	}
	return nil
}

func agencyUsernamePrefix(ag models.Agency) string {
	switch {
	case strings.HasPrefix(ag.ShortName, "สพป"):
		return "spp"
	case strings.HasPrefix(ag.ShortName, "สพม"):
		return "spm"
	case ag.ShortName == "สพฐ.":
		return "obec"
	case ag.ShortName == "สกร.":
		return "dole"
	case ag.ShortName == "สอศ.":
		return "ovec"
	case ag.ShortName == "สป.ศธ.":
		return "ops"
	default:
		return "ag"
	}
}

// seedAgencyPilotUsers creates one randomized AGENCY user for each สพป. (185),
// สพม. (62), and central agencies (สพฐ., สกร., สอศ., สป.ศธ.).
func seedAgencyPilotUsers(tx *gorm.DB) error {
	// AGENCY users belong to external agencies (ศธจ./สกร./สพป./สพม./ส่วนราชการ), not OTEPC internal groups.
	if err := tx.Model(&models.User{}).
		Where("role = ? AND group_id IS NOT NULL AND deleted_at IS NULL", models.RoleAgency).
		Update("group_id", nil).Error; err != nil {
		return err
	}

	var targetAgencies []models.Agency
	if err := tx.Where(
		"deleted_at IS NULL AND (short_name LIKE ? OR short_name LIKE ? OR short_name IN ?)",
		"สพป%", "สพม%", []string{"สพฐ.", "สกร.", "สอศ.", "สป.ศธ."},
	).Order("short_name ASC").Find(&targetAgencies).Error; err != nil {
		return err
	}

	var existingRows []struct {
		AgencyID string
	}
	if err := tx.Model(&models.User{}).
		Select("agency_id").
		Where("role = ? AND agency_id IS NOT NULL AND deleted_at IS NULL", models.RoleAgency).
		Scan(&existingRows).Error; err != nil {
		return err
	}
	hasUser := make(map[string]bool, len(existingRows))
	for _, r := range existingRows {
		hasUser[r.AgencyID] = true
	}

	type exportedRow struct {
		Username  string
		Password  string
		Fullname  string
		ShortName string
		Email     string
		Role      string
	}
	var newlyCreated []exportedRow

	for _, ag := range targetAgencies {
		if hasUser[ag.ID] {
			continue
		}

		suffix, err := randomHex(3)
		if err != nil {
			return err
		}
		plainPass, err := randomStrongPassword(12)
		if err != nil {
			return err
		}
		hashed, err := utils.HashPasswordWithPepper(plainPass)
		if err != nil {
			return err
		}

		username := fmt.Sprintf("%s_%s", agencyUsernamePrefix(ag), suffix)
		email := fmt.Sprintf("%s@example.go.th", username)
		fullname := fmt.Sprintf("เจ้าหน้าที่ประสานงาน %s", ag.ShortName)
		agID := ag.ID

		u := models.User{
			Username:           username,
			Password:           hashed,
			Fullname:           fullname,
			Role:               models.RoleAgency,
			GroupID:            nil, // External agency users are not part of OTEPC internal groups
			AgencyID:           &agID,
			AffiliationSource:  "MANUAL",
			IsActive:           true,
			Email:              email,
			MustChangePassword: true,
		}
		if err := tx.Create(&u).Error; err != nil {
			return err
		}

		newlyCreated = append(newlyCreated, exportedRow{
			Username:  username,
			Password:  plainPass,
			Fullname:  fullname,
			ShortName: ag.ShortName,
			Email:     email,
			Role:      string(models.RoleAgency),
		})
	}

	if len(newlyCreated) > 0 {
		f, err := os.Create("/tmp/agency_accounts.csv")
		if err == nil {
			defer f.Close()
			w := csv.NewWriter(f)
			_ = w.Write([]string{"username", "password", "fullname", "agency_short_name", "email", "role"})
			for _, row := range newlyCreated {
				_ = w.Write([]string{row.Username, row.Password, row.Fullname, row.ShortName, row.Email, row.Role})
			}
			w.Flush()
		}
	}

	return nil
}
