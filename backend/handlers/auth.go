package handlers

import (
	"errors"
	"log"
	cryptorand "crypto/rand"
	"crypto/sha256"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"time"
	"unicode"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
	"golang.org/x/crypto/bcrypt"
)

// ── Token helpers ─────────────────────────────────────────────────────

func signAccessToken(user *models.User) (string, error) {
	var groupName *string
	if user.Group != nil {
		groupName = &user.Group.GroupName
	}
	claims := middleware.JWTClaims{
		UserID:             user.ID,
		Role:               user.Role,
		Roles:              user.AllRoles(),
		GroupID:            user.GroupID,
		GroupName:          groupName,
		AgencyID:           user.AgencyID,
		MustChangePassword: user.MustChangePassword,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(8 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).
		SignedString([]byte(config.C.JWTSecret))
}

func rolesMatch(a, b []models.Role) bool {
	if len(a) != len(b) {
		return false
	}
	seen := make(map[models.Role]int, len(a))
	for _, r := range a {
		seen[r]++
	}
	for _, r := range b {
		if seen[r] == 0 {
			return false
		}
		seen[r]--
	}
	return true
}

func signRefreshToken(userID string) (string, error) {
	claims := jwt.RegisteredClaims{
		Subject:   userID,
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(7 * 24 * time.Hour)),
		IssuedAt:  jwt.NewNumericDate(time.Now()),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).
		SignedString([]byte(config.C.JWTRefreshSecret))
}

func setAuthCookies(c *gin.Context, access, refresh string) {
	secure := config.C.Env == "production"
	// Set SameSite=Lax to prevent cookies from being sent in cross-site POST requests.
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("access_token", access, 8*3600, "/", "", secure, true)
	c.SetCookie("refresh_token", refresh, 7*24*3600, "/api/auth", "", secure, true)
}

func clearAuthCookies(c *gin.Context) {
	secure := config.C.Env == "production"
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie("access_token", "", -1, "/", "", secure, true)
	c.SetCookie("refresh_token", "", -1, "/api/auth", "", secure, true)
}

// ── Password helpers ──────────────────────────────────────────────────

// verifyPassword handles both bcrypt and legacy formats with SALT_KEY support.
func verifyPassword(plain, stored string) (valid bool, needsRehash bool) {
	if strings.Contains(stored, ":") && !strings.HasPrefix(stored, "$2") {
		// Legacy format handling
		parts := strings.SplitN(stored, ":", 2)
		if len(parts) == 2 {
			computed := fmt.Sprintf("%x", sha256.Sum256([]byte(parts[0]+plain)))
			return computed == parts[1], true
		}
	}
	// Use modern peppered verify
	return utils.CheckPasswordWithPepper(plain, stored), false
}

func hashPassword(plain string) (string, error) {
	return utils.HashPasswordWithPepper(plain)
}

// validatePasswordPolicy enforces: ≥6 chars, upper, lower, digit, symbol
func validatePasswordPolicy(p string) []string {
	var errs []string
	if len([]rune(p)) < 6 {
		errs = append(errs, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร")
	}
	var hasUpper, hasLower, hasDigit, hasSymbol bool
	for _, ch := range p {
		switch {
		case unicode.IsUpper(ch):
			hasUpper = true
		case unicode.IsLower(ch):
			hasLower = true
		case unicode.IsDigit(ch):
			hasDigit = true
		case unicode.IsPunct(ch) || unicode.IsSymbol(ch):
			hasSymbol = true
		}
	}
	if !hasUpper {
		errs = append(errs, "ต้องมีตัวพิมพ์ใหญ่อย่างน้อย 1 ตัว")
	}
	if !hasLower {
		errs = append(errs, "ต้องมีตัวพิมพ์เล็กอย่างน้อย 1 ตัว")
	}
	if !hasDigit {
		errs = append(errs, "ต้องมีตัวเลขอย่างน้อย 1 ตัว")
	}
	if !hasSymbol {
		errs = append(errs, "ต้องมีสัญลักษณ์อย่างน้อย 1 ตัว (เช่น !@#$)")
	}
	return errs
}

// ── Handlers ──────────────────────────────────────────────────────────

// loginInput defines the request body for authentication
type loginInput struct {
	Username string `json:"username" binding:"required" example:"admin"`
	Password string `json:"password" binding:"required" example:"Admin@123456"`
}

// Login godoc
// @Summary      ลงชื่อเข้าสู่ระบบ
// @Description  ตรวจสอบสิทธิ์ผู้ใช้งานและออก JWT Token (Access & Refresh) ผ่าน HttpOnly Cookies (ใช้สำหรับเข้าถึง Swagger และ API ที่ต้องยืนยันตัวตน)
// @Tags         การยืนยันตัวตน
// @Accept       json
// @Produce      json
// @Param        credentials  body      loginInput  true  "ชื่อผู้ใช้และรหัสผ่าน"
// @Success      200  {object}  map[string]interface{} "ข้อมูลผู้ใช้และสถานะเซสชัน"
// @Failure      401  {object}  ErrorResponse          "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
// @Router       /auth/login [post]
func Login(c *gin.Context) {
	var input loginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน"})
		return
	}

	var user models.User
	if err := db.DB.Preload("Group").Preload("Agency").Where("username = ? AND deleted_at IS NULL", input.Username).First(&user).Error; err != nil {
		// Anti-timing: hash a dummy password to equalize response time
		bcrypt.CompareHashAndPassword([]byte("$2a$12$dummy"), []byte(input.Password)) //nolint
		c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"})
		return
	}

	if !user.IsActive {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "บัญชีนี้ถูกปิดการใช้งาน"})
		return
	}

	// ── Brute-force Protection Check ──────────────────────────
	if user.LockedUntil != nil && time.Now().Before(*user.LockedUntil) {
		remaining := time.Until(*user.LockedUntil).Round(time.Second)
		c.JSON(http.StatusForbidden, gin.H{
			"success": false, 
			"message": fmt.Sprintf("บัญชีถูกระงับชั่วคราวเนื่องจากระบุรหัสผ่านผิดเกินกำหนด โปรดลองใหม่ในอีก %v", remaining),
			"isLocked": true,
		})
		return
	}

	// Check password (including temp password)
	isPasswordCorrect := false
	isTemp := false

	if user.TempPassword != nil && user.TempExpiry != nil && time.Now().Before(*user.TempExpiry) {
		if valid, _ := verifyPassword(input.Password, *user.TempPassword); valid {
			isPasswordCorrect = true
			isTemp = true
		}
	}

	if !isPasswordCorrect {
		valid, needsRehash := verifyPassword(input.Password, user.Password)
		if valid {
			isPasswordCorrect = true
			if needsRehash {
				if hash, err := hashPassword(input.Password); err == nil {
					db.DB.Model(&user).Update("password", hash)
				}
			}
		}
	}

	// ── Handle Result ──────────────────────────────────────────
	if !isPasswordCorrect {
		// Increment in the database, not from the value read above. Parallel wrong-password
		// requests would otherwise all write the same count and never reach the lockout.
		newFailCount := user.FailedAttempts + 1
		if err := db.DB.Raw("UPDATE users SET failed_attempts = failed_attempts + 1 WHERE id = ? RETURNING failed_attempts", user.ID).
			Scan(&newFailCount).Error; err != nil {
			log.Printf("Login: failed to increment failed_attempts for %s: %v", user.ID, err)
		}

		if newFailCount >= 5 {
			lockTime := time.Now().Add(15 * time.Minute)
			if err := db.DB.Model(&user).Update("locked_until", &lockTime).Error; err != nil {
				log.Printf("Login: failed to lock account %s: %v", user.ID, err)
			}
			db.DB.Create(&models.Log{UserID: strPtr(user.ID), Action: "ACCOUNT_LOCKED", Details: strPtr("Wrong password 5 times")})
		}
		db.DB.Create(&models.Log{UserID: strPtr(user.ID), Action: "LOGIN_FAILED", Details: strPtr(fmt.Sprintf("Attempt %d/5", newFailCount))})
		
		c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"})
		return
	}

	// Success: Reset failure tracking
	if user.FailedAttempts > 0 || user.LockedUntil != nil {
		db.DB.Model(&user).Updates(map[string]any{"failed_attempts": 0, "locked_until": nil})
	}

	if isTemp {
		db.DB.Model(&user).Updates(map[string]any{
			"temp_password": nil, "temp_expiry": nil,
			"must_change_password": true,
		})
		user.MustChangePassword = true
	}

	// issueTokens...
	access, err := signAccessToken(&user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}
	refresh, err := signRefreshToken(user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}

	setAuthCookies(c, access, refresh)
	db.DB.Create(&models.Log{UserID: strPtr(user.ID), Action: "LOGIN"})

	groupName := (*string)(nil)
	if user.Group != nil {
		groupName = &user.Group.GroupName
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"user": gin.H{
			"id":                 user.ID,
			"username":           user.Username,
			"fullname":           user.Fullname,
			"role":               user.Role,
			"roles":              user.AllRoles(),
			"extraRoles":         user.ExtraRoles,
			"groupId":            user.GroupID,
			"groupName":          groupName,
			"agencyId":           user.AgencyID,
			"agency":             user.Agency,
			"affiliationSource":  user.AffiliationSource,
			"email":              user.Email,
			"phone":              user.Phone,
			"mustChangePassword": user.MustChangePassword,
		},
	})
}

// Logout godoc
// @Summary      ออกจากระบบ
// @Description  ล้าง Cookie ยืนยันตัวตน (access_token และ refresh_token) ออกจากเบราว์เซอร์
// @Tags         การยืนยันตัวตน
// @Produce      json
// @Success      200  {object}  map[string]interface{}  "ออกจากระบบสำเร็จ"
// @Router       /auth/logout [post]
func Logout(c *gin.Context) {
	clearAuthCookies(c)
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// Me godoc
// @Summary      ดึงข้อมูลผู้ใช้งานปัจจุบัน
// @Description  ตรวจสอบสิทธิ์จาก JWT Cookie และคืนข้อมูลบัญชีผู้ใช้ บทบาท กลุ่มงาน และหน่วยงานสังกัด
// @Tags         การยืนยันตัวตน
// @Produce      json
// @Security     ApiKeyAuth
// @Success      200  {object}  map[string]interface{}  "ข้อมูลผู้ใช้งานปัจจุบัน"
// @Failure      401  {object}  ErrorResponse           "ยังไม่ได้เข้าสู่ระบบหรือโทเค็นหมดอายุ"
// @Router       /auth/me [get]
func Me(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	var user models.User
	if err := db.DB.Preload("Group").Preload("Agency").Where("id = ? AND deleted_at IS NULL", userID).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	groupName := (*string)(nil)
	if user.Group != nil {
		groupName = &user.Group.GroupName
	}

	// Refresh access_token cookie when DB roles changed since token issuance
	allRoles := user.AllRoles()
	if !rolesMatch(allRoles, middleware.GetRoles(c)) {
		if access, err := signAccessToken(&user); err == nil {
			secure := config.C.Env == "production"
			c.SetSameSite(http.SameSiteLaxMode)
			c.SetCookie("access_token", access, 8*3600, "/", "", secure, true)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"user": gin.H{
			"id":                 user.ID,
			"username":           user.Username,
			"fullname":           user.Fullname,
			"role":               user.Role,
			"roles":              allRoles,
			"extraRoles":         user.ExtraRoles,
			"groupId":            user.GroupID,
			"groupName":          groupName,
			"agencyId":           user.AgencyID,
			"agency":             user.Agency,
			"affiliationSource":  user.AffiliationSource,
			"email":              user.Email,
			"phone":              user.Phone,
			"mustChangePassword": user.MustChangePassword,
		},
	})
}

// POST /api/auth/ws-ticket — single-use, 30-second ticket for the WebSocket upgrade.
// The access JWT itself is never returned to page scripts.
func WSTicket(c *gin.Context) {
	ticket, err := middleware.IssueWSTicket(c)
	if err != nil {
		status := http.StatusInternalServerError
		if errors.Is(err, middleware.ErrWSTicketsFull) {
			status = http.StatusTooManyRequests
		}
		c.JSON(status, gin.H{"success": false, "message": "ไม่สามารถสร้างการเชื่อมต่อแบบเรียลไทม์ได้"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": gin.H{"ticket": ticket}})
}

type forgotPasswordInput struct {
	Email string `json:"email" binding:"required,email"`
}

// POST /api/auth/forgot-password
func ForgotPassword(c *gin.Context) {
	var input forgotPasswordInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณากรอกอีเมล"})
		return
	}

	var user models.User
	if err := db.DB.Where("email = ? AND deleted_at IS NULL AND is_active = true", input.Email).
		First(&user).Error; err != nil {
		// Return success regardless to prevent email enumeration
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "หากอีเมลนี้มีในระบบ คุณจะได้รับรหัสผ่านชั่วคราว"})
		return
	}

	temp, err := generateTempPasswordForAuth()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}
	hash, err := hashPassword(temp)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}

	expiry := time.Now().Add(24 * time.Hour)
	db.DB.Model(&user).Updates(map[string]any{
		"temp_password":        hash,
		"temp_expiry":          expiry,
		"must_change_password": true,
	})

	db.DB.Create(&models.Log{UserID: strPtr(user.ID), Action: "PASSWORD_RESET_REQUESTED"})

	// In production, send email here. For now return temp password in response (dev only).
	resp := gin.H{"success": true, "message": "ส่งรหัสผ่านชั่วคราวไปยังอีเมลแล้ว"}
	if config.C.Env != "production" {
		resp["_dev_tempPassword"] = temp // Remove in production
	}
	c.JSON(http.StatusOK, resp)
}

// POST /api/auth/reset-password — public endpoint consuming email reset token
func ResetPassword(c *gin.Context) {
	var input struct {
		Token       string `json:"token" binding:"required"`
		NewPassword string `json:"newPassword" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ครบถ้วน"})
		return
	}

	if errs := validatePasswordPolicy(input.NewPassword); len(errs) > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": errs[0]})
		return
	}

	var user models.User
	if err := db.DB.Where("reset_token = ? AND reset_token_expiry > ? AND deleted_at IS NULL AND is_active = true",
		strings.TrimSpace(input.Token), time.Now()).First(&user).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว"})
		return
	}

	hash, err := hashPassword(input.NewPassword)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}

	if err := db.DB.Model(&user).Updates(map[string]any{
		"password":             hash,
		"reset_token":          nil,
		"reset_token_expiry":   nil,
		"must_change_password": false,
		"failed_attempts":      0,
		"locked_until":         nil,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ตั้งรหัสผ่านใหม่ไม่สำเร็จ"})
		return
	}

	db.DB.Create(&models.Log{UserID: strPtr(user.ID), Action: "PASSWORD_RESET_COMPLETED"})
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว"})
}

func generateTempPasswordForAuth() (string, error) {
	const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"
	b := make([]byte, 8)
	for i := range b {
		n, err := cryptorand.Int(cryptorand.Reader, big.NewInt(int64(len(chars))))
		if err != nil {
			return "", err
		}
		b[i] = chars[n.Int64()]
	}
	return fmt.Sprintf("%s-%s", string(b[:4]), string(b[4:])), nil
}

type changePasswordInput struct {
	OldPassword string `json:"oldPassword" binding:"required"`
	NewPassword string `json:"newPassword" binding:"required"`
}

// POST /api/auth/change-password
func ChangePassword(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)
	var input changePasswordInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	if errs := validatePasswordPolicy(input.NewPassword); len(errs) > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": errs[0]})
		return
	}

	var user models.User
	if err := db.DB.First(&user, "id = ?", userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	if valid, _ := verifyPassword(input.OldPassword, user.Password); !valid {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รหัสผ่านเดิมไม่ถูกต้อง"})
		return
	}

	hash, err := hashPassword(input.NewPassword)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}

	db.DB.Model(&user).Updates(map[string]any{
		"password":             hash,
		"must_change_password": false,
	})
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "เปลี่ยนรหัสผ่านเรียบร้อย"})
}

// PUT /api/auth/profile
func UpdateProfile(c *gin.Context) {
	userID, _, _ := middleware.GetClaims(c)

	var input struct {
		Fullname string  `json:"fullname"`
		Email    string  `json:"email"`
		Phone    string  `json:"phone"`
		AgencyID *string `json:"agencyId"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	var existing models.User
	if err := db.DB.Where("id = ? AND deleted_at IS NULL", userID).First(&existing).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	updates := make(map[string]interface{})
	if v := strings.TrimSpace(input.Fullname); v != "" {
		updates["fullname"] = v
	}
	if v := strings.TrimSpace(input.Email); v != "" {
		updates["email"] = v
	}
	if v := strings.TrimSpace(input.Phone); v != "" {
		updates["phone"] = v
	}

	agencyUpdated := false
	if input.AgencyID != nil {
		if existing.AffiliationSource == "EDUID" {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ข้อมูลสังกัดเชื่อมต่อจาก Edu ID แล้ว ไม่สามารถแก้ไขผ่านระบบนี้ได้"})
			return
		}
		trimmed := strings.TrimSpace(*input.AgencyID)
		if trimmed == "" {
			updates["agency_id"] = nil
		} else {
			var ag models.Agency
			if err := db.DB.Where("id = ? AND deleted_at IS NULL", trimmed).First(&ag).Error; err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่พบหน่วยงานสังกัดที่เลือก"})
				return
			}
			updates["agency_id"] = ag.ID
		}
		updates["affiliation_source"] = "MANUAL"
		agencyUpdated = true
	}

	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่มีข้อมูลที่ต้องการแก้ไข"})
		return
	}

	if err := db.DB.Model(&models.User{}).Where("id = ?", userID).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัพเดทข้อมูลไม่สำเร็จ"})
		return
	}

	var updated models.User
	if err := db.DB.Preload("Group").Preload("Agency").First(&updated, "id = ?", userID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อ่านข้อมูลผู้ใช้หลัง update ไม่สำเร็จ"})
		return
	}

	if agencyUpdated {
		if access, err := signAccessToken(&updated); err == nil {
			if refresh, err := signRefreshToken(updated.ID); err == nil {
				setAuthCookies(c, access, refresh)
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "อัพเดทข้อมูลสำเร็จ",
		"user": gin.H{
			"id":                updated.ID,
			"username":          updated.Username,
			"fullname":          updated.Fullname,
			"email":             updated.Email,
			"phone":             updated.Phone,
			"role":              updated.Role,
			"agencyId":          updated.AgencyID,
			"agency":            updated.Agency,
			"affiliationSource": updated.AffiliationSource,
		},
	})
}
