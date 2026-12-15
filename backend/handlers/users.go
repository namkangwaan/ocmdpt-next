package handlers

import (
	cryptorand "crypto/rand"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/smtp"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"
)

type createUserInput struct {
	Username           string           `json:"username" binding:"required"`
	Password           string           `json:"password" binding:"required"`
	Fullname           string           `json:"fullname" binding:"required"`
	Role               models.Role      `json:"role"     binding:"required"`
	ExtraRoles         *models.RoleList `json:"extraRoles"`
	GroupID            *string          `json:"groupId"`
	AgencyID           *string          `json:"agencyId"`
	Email              string           `json:"email"`
	Phone              *string          `json:"phone"`
	MustChangePassword *bool            `json:"mustChangePassword"`
}

type updateUserInput struct {
	Username           string           `json:"username"`
	Password           string           `json:"password"`
	Fullname           string           `json:"fullname"`
	TitleTh            *string          `json:"titleTh"`
	FirstNameTh        *string          `json:"firstNameTh"`
	MiddleNameTh       *string          `json:"middleNameTh"`
	LastNameTh         *string          `json:"lastNameTh"`
	TitleEn            *string          `json:"titleEn"`
	FirstNameEn        *string          `json:"firstNameEn"`
	MiddleNameEn       *string          `json:"middleNameEn"`
	LastNameEn         *string          `json:"lastNameEn"`
	Nickname           *string          `json:"nickname"`
	Gender             *string          `json:"gender"`
	EmployeeCode       *string          `json:"employeeCode"`
	PositionTitle      *string          `json:"positionTitle"`
	PersonnelType      *string          `json:"personnelType"`
	PositionLevel      *string          `json:"positionLevel"`
	Role               models.Role      `json:"role"`
	ExtraRoles         *models.RoleList `json:"extraRoles"`
	GroupID            *string          `json:"groupId"`
	AgencyID           *string          `json:"agencyId"`
	Email              string           `json:"email"`
	Phone              *string          `json:"phone"`
	IsActive           *bool            `json:"isActive"`
	MustChangePassword *bool            `json:"mustChangePassword"`
	PasskeyEnabled     *bool            `json:"passkeyEnabled"`
}

var validAssignableRoles = map[models.Role]bool{
	models.RoleAdmin:    true,
	models.RoleDirector: true,
	models.RoleHead:     true,
	models.RoleStaff:    true,
	models.RoleClerk:    true,
	models.RoleAgency:   true,
}

func sanitizeExtraRoles(primary models.Role, raw []models.Role) models.RoleList {
	seen := map[models.Role]bool{primary: true}
	out := make(models.RoleList, 0, len(raw))
	for _, r := range raw {
		if validAssignableRoles[r] && !seen[r] {
			seen[r] = true
			out = append(out, r)
		}
	}
	return out
}

func roleListContains(roles []models.Role, target models.Role) bool {
	for _, r := range roles {
		if r == target {
			return true
		}
	}
	return false
}

// canManageUserScope verifies whether caller (HEAD/STAFF, including multi-role) has access to target user:
// - HEAD: internal members of HEAD's group (non-AGENCY) OR external AGENCY users whose agency belongs to HEAD's group
// - STAFF: external AGENCY users whose agency is assigned to STAFF in staff_agencies
func canManageUserScope(callerID string, roles []models.Role, groupID *string, target *models.User) bool {
	if roleListContains(roles, models.RoleAdmin) || roleListContains(roles, models.RoleDirector) {
		return true
	}
	if roleListContains(roles, models.RoleHead) {
		if groupID == nil || *groupID == "" {
			return false
		}
		if target.Role != models.RoleAgency {
			return target.GroupID != nil && *target.GroupID == *groupID
		}
		if target.AgencyID == nil || *target.AgencyID == "" {
			return false
		}
		var count int64
		if err := db.DB.Model(&models.Agency{}).
			Where("id = ? AND group_id = ? AND deleted_at IS NULL", *target.AgencyID, *groupID).
			Count(&count).Error; err != nil {
			return false
		}
		return count > 0
	}
	if roleListContains(roles, models.RoleStaff) {
		if target.Role != models.RoleAgency || target.AgencyID == nil || *target.AgencyID == "" {
			return false
		}
		var count int64
		if err := db.DB.Model(&models.StaffAgency{}).
			Where("user_id = ? AND agency_id = ? AND deleted_at IS NULL", callerID, *target.AgencyID).
			Count(&count).Error; err != nil {
			return false
		}
		return count > 0
	}
	return false
}

// GET /api/users
func ListUsers(c *gin.Context) {
	callerID, _, groupID := middleware.GetClaims(c)
	roles := middleware.GetRoles(c)
	scope := strings.ToLower(strings.TrimSpace(c.Query("scope")))

	query := db.DB.Model(&models.User{}).Preload("Group").Preload("Agency").
		Where("deleted_at IS NULL")

	switch {
	case roleListContains(roles, models.RoleAdmin) || roleListContains(roles, models.RoleDirector):
		switch scope {
		case "internal":
			query = query.Where("role != ?", models.RoleAgency)
		case "agency":
			query = query.Where("role = ?", models.RoleAgency)
		}
	case roleListContains(roles, models.RoleHead):
		if groupID == nil || *groupID == "" {
			c.JSON(http.StatusOK, gin.H{"success": true, "data": []models.User{}})
			return
		}
		const agencyInGroupExpr = "role = ? AND agency_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL)"
		switch scope {
		case "internal":
			query = query.Where("group_id = ? AND role != ?", *groupID, models.RoleAgency)
		case "agency":
			query = query.Where(agencyInGroupExpr, models.RoleAgency, *groupID)
		default:
			query = query.Where(
				"(group_id = ? AND role != ?) OR ("+agencyInGroupExpr+")",
				*groupID, models.RoleAgency, models.RoleAgency, *groupID,
			)
		}
	case roleListContains(roles, models.RoleStaff):
		// STAFF (including dual-role CLERK+STAFF) sees only external AGENCY users for agencies assigned to them
		query = query.Where(
			"role = ? AND agency_id IN (SELECT agency_id FROM staff_agencies WHERE user_id = ? AND deleted_at IS NULL)",
			models.RoleAgency, callerID,
		)
	default:
		c.JSON(http.StatusOK, gin.H{"success": true, "data": []models.User{}})
		return
	}

	if r := c.Query("role"); r != "" {
		query = query.Where("(role = ? OR extra_roles @> ?::jsonb)", r, fmt.Sprintf("[%q]", r))
	}
	if g := c.Query("groupId"); g != "" {
		query = query.Where("group_id = ?", g)
	}
	if search := c.Query("search"); search != "" {
		like := "%" + search + "%"
		query = query.Where("fullname ILIKE ? OR username ILIKE ?", like, like)
	}

	var users []models.User
	if err := query.Order("fullname ASC").Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": users})
}

// GET /api/users/:id
func GetUser(c *gin.Context) {
	callerID, _, groupID := middleware.GetClaims(c)
	roles := middleware.GetRoles(c)
	id := c.Param("id")

	var user models.User
	if err := db.DB.Preload("Group").Preload("Agency").
		Where("id = ? AND deleted_at IS NULL", id).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	if !canManageUserScope(callerID, roles, groupID, &user) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึงผู้ใช้นอกกลุ่มหรือนอกความรับผิดชอบ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": user})
}

// POST /api/users
func CreateUser(c *gin.Context) {
	callerID, role, groupID := middleware.GetClaims(c)
	var input createUserInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ครบถ้วน"})
		return
	}

	if errs := validatePasswordPolicy(input.Password); len(errs) > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": errs[0]})
		return
	}

	var existing models.User
	if err := db.DB.Where("username = ? AND deleted_at IS NULL", input.Username).
		First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "ชื่อผู้ใช้นี้มีอยู่แล้ว"})
		return
	}

	var cleanExtra models.RoleList
	if input.ExtraRoles != nil {
		cleanExtra = sanitizeExtraRoles(input.Role, *input.ExtraRoles)
	}

	// External AGENCY users must not belong to an OTEPC internal group
	if input.Role == models.RoleAgency {
		input.GroupID = nil
	}

	// HEAD can only create users in their own group
	if role == models.RoleHead {
		if input.Role == models.RoleAgency {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "หัวหน้ากลุ่มไม่สามารถสร้างบัญชีผู้ใช้หน่วยงานภายนอก (AGENCY) ได้"})
			return
		}
		if groupID == nil {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "หัวหน้ากลุ่มไม่พบข้อมูลกลุ่ม"})
			return
		}
		// Force groupID to caller's group (prevent escalation)
		input.GroupID = groupID

		// HEAD cannot create ADMIN or DIRECTOR roles
		if input.Role == models.RoleAdmin || input.Role == models.RoleDirector ||
			roleListContains(cleanExtra, models.RoleAdmin) || roleListContains(cleanExtra, models.RoleDirector) {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "หัวหน้ากลุ่มไม่สามารถสร้างบทบาท ADMIN หรือ DIRECTOR ได้"})
			return
		}

		// Check HEAD limit: only 1 active HEAD per group
		if input.Role == models.RoleHead {
			var activeHeadCount int64
			db.DB.Model(&models.User{}).Where("group_id = ? AND role = ? AND is_active = ? AND deleted_at IS NULL", groupID, models.RoleHead, true).Count(&activeHeadCount)
			if activeHeadCount >= 1 {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "กลุ่มนี้มีหัวหน้ากลุ่มอยู่แล้ว (Inactive HEAD ไม่นับรวมในลิมิต)"})
				return
			}
		}
	}

	// Check CLERK limit: at most 1 active CLERK per group (except Group 3)
	if input.Role == models.RoleClerk || roleListContains(cleanExtra, models.RoleClerk) {
		if err := enforceClerkGroupLimit(db.DB, input.GroupID, ""); err != nil {
			c.JSON(http.StatusConflict, gin.H{"success": false, "message": err.Error()})
			return
		}
	}

	hash, err := hashPassword(input.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เกิดข้อผิดพลาด"})
		return
	}

	user := models.User{
		Username:           input.Username,
		Password:           hash,
		Fullname:           input.Fullname,
		Role:               input.Role,
		ExtraRoles:         cleanExtra,
		GroupID:            input.GroupID,
		AgencyID:           input.AgencyID,
		Email:              input.Email,
		Phone:              input.Phone,
		IsActive:           true,
		MustChangePassword: input.MustChangePassword != nil && *input.MustChangePassword,
	}

	if err := db.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไม่สำเร็จ"})
		return
	}

	db.DB.Create(&models.Log{UserID: strPtr(callerID), Action: "USER_CREATED",
		Details: strPtr("username=" + user.Username)})

	c.JSON(http.StatusCreated, gin.H{"success": true, "data": user})
}

// PUT /api/users/:id
func UpdateUser(c *gin.Context) {
	callerID, _, _ := middleware.GetClaims(c)
	id := c.Param("id")

	var input updateUserInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	var user models.User
	if err := db.DB.First(&user, "id = ? AND deleted_at IS NULL", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	updates := map[string]any{}
	if v := strings.TrimSpace(input.Username); v != "" && v != user.Username {
		var dup int64
		if err := db.DB.Model(&models.User{}).Where("username = ? AND id != ? AND deleted_at IS NULL", v, id).Count(&dup).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ตรวจสอบชื่อผู้ใช้ไม่สำเร็จ"})
			return
		}
		if dup > 0 {
			c.JSON(http.StatusConflict, gin.H{"success": false, "message": "ชื่อผู้ใช้นี้มีอยู่แล้ว"})
			return
		}
		updates["username"] = v
	}
	if strings.TrimSpace(input.Password) != "" {
		if errs := validatePasswordPolicy(input.Password); len(errs) > 0 {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": errs[0]})
			return
		}
		hash, err := hashPassword(input.Password)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "เข้ารหัสรหัสผ่านไม่สำเร็จ"})
			return
		}
		updates["password"] = hash
	}
	if input.Fullname != "" {
		updates["fullname"] = input.Fullname
	}
	if input.TitleTh != nil {
		updates["title_th"] = strings.TrimSpace(*input.TitleTh)
	}
	if input.FirstNameTh != nil {
		updates["first_name_th"] = strings.TrimSpace(*input.FirstNameTh)
	}
	if input.MiddleNameTh != nil {
		updates["middle_name_th"] = strings.TrimSpace(*input.MiddleNameTh)
	}
	if input.LastNameTh != nil {
		updates["last_name_th"] = strings.TrimSpace(*input.LastNameTh)
	}
	if input.TitleEn != nil {
		updates["title_en"] = strings.TrimSpace(*input.TitleEn)
	}
	if input.FirstNameEn != nil {
		updates["first_name_en"] = strings.TrimSpace(*input.FirstNameEn)
	}
	if input.MiddleNameEn != nil {
		updates["middle_name_en"] = strings.TrimSpace(*input.MiddleNameEn)
	}
	if input.LastNameEn != nil {
		updates["last_name_en"] = strings.TrimSpace(*input.LastNameEn)
	}
	if input.Nickname != nil {
		updates["nickname"] = strings.TrimSpace(*input.Nickname)
	}
	if input.Gender != nil {
		updates["gender"] = strings.TrimSpace(*input.Gender)
	}
	if input.EmployeeCode != nil {
		updates["employee_code"] = strings.TrimSpace(*input.EmployeeCode)
	}
	if input.PositionTitle != nil {
		updates["position_title"] = strings.TrimSpace(*input.PositionTitle)
	}
	if input.PersonnelType != nil {
		updates["personnel_type"] = strings.TrimSpace(*input.PersonnelType)
	}
	if input.PositionLevel != nil {
		updates["position_level"] = strings.TrimSpace(*input.PositionLevel)
	}
	if input.Role != "" {
		updates["role"] = input.Role
	}
	if input.Email != "" {
		updates["email"] = input.Email
	}
	if input.Phone != nil {
		updates["phone"] = input.Phone
	}
	if input.GroupID != nil {
		if strings.TrimSpace(*input.GroupID) == "" {
			updates["group_id"] = nil
		} else {
			updates["group_id"] = *input.GroupID
		}
	}
	if input.AgencyID != nil {
		if strings.TrimSpace(*input.AgencyID) == "" {
			updates["agency_id"] = nil
		} else {
			updates["agency_id"] = *input.AgencyID
		}
	}
	if input.IsActive != nil {
		updates["is_active"] = *input.IsActive
	}
	if input.MustChangePassword != nil {
		updates["must_change_password"] = *input.MustChangePassword
	}
	if input.PasskeyEnabled != nil {
		updates["passkey_enabled"] = *input.PasskeyEnabled
	}

	resultingRole := user.Role
	if input.Role != "" {
		resultingRole = input.Role
	}
	if resultingRole == models.RoleAgency {
		updates["group_id"] = nil
	}
	resultingExtraRoles := sanitizeExtraRoles(resultingRole, user.ExtraRoles)
	if input.ExtraRoles != nil {
		resultingExtraRoles = sanitizeExtraRoles(resultingRole, *input.ExtraRoles)
		updates["extra_roles"] = resultingExtraRoles
	} else if input.Role != "" {
		// Ensure primary role isn't duplicated inside extra_roles when role changes.
		updates["extra_roles"] = resultingExtraRoles
	}

	_, callerRole, _ := middleware.GetClaims(c)
	if callerRole == models.RoleHead && (resultingRole == models.RoleAdmin || resultingRole == models.RoleDirector ||
		roleListContains(resultingExtraRoles, models.RoleAdmin) || roleListContains(resultingExtraRoles, models.RoleDirector)) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "หัวหน้ากลุ่มไม่สามารถกำหนดบทบาท ADMIN หรือ DIRECTOR ได้"})
		return
	}

	resultingGroupID := user.GroupID
	if input.GroupID != nil {
		resultingGroupID = input.GroupID
	}
	resultingActive := user.IsActive
	if input.IsActive != nil {
		resultingActive = *input.IsActive
	}
	if (resultingRole == models.RoleClerk || roleListContains(resultingExtraRoles, models.RoleClerk)) && resultingActive {
		if err := enforceClerkGroupLimit(db.DB, resultingGroupID, user.ID); err != nil {
			c.JSON(http.StatusConflict, gin.H{"success": false, "message": err.Error()})
			return
		}
	}

	if err := db.DB.Model(&user).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัพเดตไม่สำเร็จ"})
		return
	}

	db.DB.Create(&models.Log{UserID: strPtr(callerID), Action: "USER_UPDATED",
		Details: strPtr("id=" + id)})

	var reloaded models.User
	_ = db.DB.Preload("Group").Preload("Agency").First(&reloaded, "id = ?", id)
	ws.EmitToUser(id, ws.EventUserUpdated, gin.H{"userId": id})
	c.JSON(http.StatusOK, gin.H{"success": true, "data": reloaded})
}

// POST /api/users/:id/disable-2fa
func DisableUser2FA(c *gin.Context) {
	callerID, _, _ := middleware.GetClaims(c)
	id := c.Param("id")

	var user models.User
	if err := db.DB.First(&user, "id = ? AND deleted_at IS NULL", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	if err := db.DB.Model(&user).Updates(map[string]any{
		"two_factor_enabled": false,
		"two_factor_secret":  nil,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ปลด 2FA ไม่สำเร็จ"})
		return
	}

	db.DB.Create(&models.Log{UserID: strPtr(callerID), Action: "USER_2FA_DISABLED",
		Details: strPtr("username=" + user.Username)})

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ปลดการยืนยันตัวตนสองชั้น (2FA) เรียบร้อยแล้ว"})
}

// POST /api/users/:id/send-reset-link — generates crypto/rand token and emails reset link
func SendResetPasswordLink(c *gin.Context) {
	callerID, _, groupID := middleware.GetClaims(c)
	roles := middleware.GetRoles(c)
	id := c.Param("id")

	var user models.User
	if err := db.DB.First(&user, "id = ? AND deleted_at IS NULL", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	// IDOR Fix: HEAD/STAFF can only reset passwords for users within their group or assigned agencies
	if !canManageUserScope(callerID, roles, groupID, &user) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการผู้ใช้นอกกลุ่มหรือนอกความรับผิดชอบ"})
		return
	}

	if strings.TrimSpace(user.Email) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ผู้ใช้งานยังไม่มีอีเมลในระบบ"})
		return
	}

	tokenBytes := make([]byte, 32)
	if _, err := cryptorand.Read(tokenBytes); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "สร้าง token ไม่สำเร็จ"})
		return
	}
	token := hex.EncodeToString(tokenBytes)
	expiry := time.Now().Add(24 * time.Hour)

	if err := db.DB.Model(&user).Updates(map[string]any{
		"reset_token":          token,
		"reset_token_expiry":   expiry,
		"must_change_password": true,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกลิงก์รีเซ็ตไม่สำเร็จ"})
		return
	}

	baseURL := strings.TrimRight(os.Getenv("FRONTEND_URL"), "/")
	if baseURL == "" {
		baseURL = "http://localhost:3000"
	}
	resetLink := fmt.Sprintf("%s/reset-password?token=%s", baseURL, token)

	emailSent := false
	smtpHost := os.Getenv("SMTP_HOST")
	smtpPort := os.Getenv("SMTP_PORT")
	smtpUser := os.Getenv("SMTP_USER")
	smtpPass := os.Getenv("SMTP_PASS")
	smtpFrom := os.Getenv("SMTP_FROM")
	if smtpHost != "" && smtpPort != "" && smtpFrom != "" {
		msg := fmt.Sprintf(
			"From: %s\r\nTo: %s\r\nSubject: oCMD Platform - Reset Password\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n"+
				"เรียน %s\r\n\r\nกรุณาคลิกลิงก์ด้านล่างเพื่อตั้งรหัสผ่านใหม่ (ใช้ได้ภายใน 24 ชั่วโมง):\r\n%s\r\n",
			smtpFrom, user.Email, user.Fullname, resetLink,
		)
		var auth smtp.Auth
		if smtpUser != "" {
			auth = smtp.PlainAuth("", smtpUser, smtpPass, smtpHost)
		}
		if err := smtp.SendMail(smtpHost+":"+smtpPort, auth, smtpFrom, []string{user.Email}, []byte(msg)); err == nil {
			emailSent = true
		}
	}

	db.DB.Create(&models.Log{UserID: strPtr(callerID), Action: "PASSWORD_RESET_LINK_SENT",
		Details: strPtr("username=" + user.Username)})

	resp := gin.H{
		"success":   true,
		"email":     user.Email,
		"emailSent": emailSent,
		"expiresAt": expiry,
		"message":   "สร้างลิงก์รีเซ็ตรหัสผ่านเรียบร้อยแล้ว",
	}
	if emailSent {
		resp["message"] = fmt.Sprintf("ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมล %s เรียบร้อยแล้ว", user.Email)
	} else if config.C.Env != "production" {
		resp["resetLink"] = resetLink
		resp["message"] = fmt.Sprintf("สร้างลิงก์รีเซ็ตสำหรับ %s แล้ว (ยังไม่ได้ตั้งค่า SMTP จึงแสดงลิงก์สำหรับทดสอบ)", user.Email)
	}
	c.JSON(http.StatusOK, resp)
}

// DELETE /api/users/:id — user-tracked soft delete
func DeleteUser(c *gin.Context) {
	callerID, _, _ := middleware.GetClaims(c)
	id := c.Param("id")

	// Prevent self-deletion
	if id == callerID {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่สามารถลบตัวเองได้"})
		return
	}

	var user models.User
	if err := db.DB.First(&user, "id = ? AND deleted_at IS NULL", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	// Soft Delete with Identification
	db.DB.Model(&user).Update("deleted_by_id", callerID)
	if err := db.DB.Delete(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบไม่สำเร็จ"})
		return
	}

	db.DB.Create(&models.Log{UserID: strPtr(callerID), Action: "USER_DELETED",
		TraceID: c.GetString("TraceID")})

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ลบผู้ใช้เรียบร้อย"})
}

// POST /api/users/:id/reset-password
func ResetUserPassword(c *gin.Context) {
	callerID, _, groupID := middleware.GetClaims(c)
	roles := middleware.GetRoles(c)
	id := c.Param("id")

	var user models.User
	if err := db.DB.First(&user, "id = ? AND deleted_at IS NULL", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบผู้ใช้"})
		return
	}

	// IDOR Fix: HEAD/STAFF can only reset passwords for users within their group or assigned agencies
	if !canManageUserScope(callerID, roles, groupID, &user) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการผู้ใช้นอกกลุ่มหรือนอกความรับผิดชอบ"})
		return
	}

	temp, err := generateTempPassword()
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

	db.DB.Create(&models.Log{UserID: strPtr(callerID), Action: "PASSWORD_RESET",
		Details: strPtr("username=" + user.Username)})

	c.JSON(http.StatusOK, gin.H{
		"success":      true,
		"tempPassword": temp,
		"expiresAt":    expiry,
		"message":      "รหัสผ่านชั่วคราวถูกตั้งค่าแล้ว ผู้ใช้ต้องเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งถัดไป",
	})
}

// GET /api/users/group-stats — summary of staff workload for HEAD
func GetGroupStaffStats(c *gin.Context) {
	_, role, groupID := middleware.GetClaims(c)

	if role != models.RoleHead && role != models.RoleAdmin && role != models.RoleDirector {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้"})
		return
	}

	targetGroupID := c.Query("groupId")
	if middleware.HasRole(c, models.RoleHead) && !middleware.HasAnyRole(c, models.RoleDirector, models.RoleAdmin) {
		targetGroupID = ""
	}
	if targetGroupID == "" && groupID != nil {
		targetGroupID = *groupID
	}

	if targetGroupID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาระบุกลุ่มงาน"})
		return
	}

	// 1. Get all staff in group
	var staff []models.User
	db.DB.Where("group_id = ? AND role IN ?", targetGroupID, []models.Role{models.RoleStaff, models.RoleClerk}).
		Where("is_active = true AND deleted_at IS NULL").
		Find(&staff)

	// 2. Aggregate counts per staff per status
	type staffStat struct {
		UserID   string             `json:"userId"`
		Fullname string             `json:"fullname"`
		Status   models.OrderStatus `json:"status"`
		Count    int64              `json:"count"`
	}
	var rawStats []staffStat
	db.DB.Model(&models.Order{}).
		Select("assigned_to_id as user_id, status, count(*) as count").
		Where("group_id = ? AND assigned_to_id IS NOT NULL", targetGroupID).
		Group("assigned_to_id, status").
		Scan(&rawStats)

	// 3. Transform to UI-friendly format
	result := []any{}
	for _, s := range staff {
		statsMap := map[string]int64{
			"ASSIGNED": 0,
			"AUDITING": 0,
			"FINISHED": 0, // Simplified for UI
		}
		for _, rs := range rawStats {
			if rs.UserID == s.ID {
				switch rs.Status {
				case models.StatusAssigned:
					statsMap["ASSIGNED"] = rs.Count
				case models.StatusAuditing, models.StatusRequestingInfo, models.StatusInfoReceived:
					statsMap["AUDITING"] += rs.Count
				case models.StatusAuditFinished, models.StatusWaitingApproval, models.StatusProposed:
					statsMap["FINISHED"] += rs.Count
				}
			}
		}
		result = append(result, gin.H{
			"userId":   s.ID,
			"fullname": s.Fullname,
			"role":     s.Role,
			"stats":    statsMap,
		})
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": result})
}

// POST /api/users/:id/unlock
func UnlockUser(c *gin.Context) {
	id := c.Param("id")
	if err := db.DB.Model(&models.User{}).Where("id = ?", id).Updates(map[string]any{
		"failed_attempts": 0,
		"locked_until":    nil,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถปลดล็อคได้"})
		return
	}

	adminID, _, _ := middleware.GetClaims(c)
	db.DB.Create(&models.Log{UserID: &adminID, Action: "ACCOUNT_UNLOCKED", Details: strPtr("Manual unlock for user: " + id)})

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "ปลดล็อคผู้ใช้งานเรียบร้อยแล้ว"})
}

// generateTempPassword wraps the shared generator from auth.go...
func generateTempPassword() (string, error) { return generateTempPasswordForAuth() }
