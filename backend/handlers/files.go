package handlers

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"gorm.io/gorm/clause"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
	"gorm.io/gorm"
)

const uploadDir = "./uploads"

// fileTokenPattern matches the tokens ever issued by the upload handler: lowercase hex, 48
// characters today (24 random bytes) and 32 characters for uploads made before the switch to
// crypto/rand. It must stay free of glob metacharacters (* ? [ ]) because the token is used
// in a filepath.Glob pattern.
var fileTokenPattern = regexp.MustCompile(`^[0-9a-f]{32,64}$`)

// uploadTempPrefix marks an upload that has not finished validation. Such files are
// never served: DownloadFile globs "<token>.*", and a temp name has no extension
// (os.CreateTemp fills the "*" with digits), so no token can match one.
const uploadTempPrefix = ".upload-"

func InitFileUploads() {
	if _, err := os.Stat(uploadDir); os.IsNotExist(err) {
		_ = os.MkdirAll(uploadDir, 0755)
	}
	sweepStaleUploads(time.Hour)
}

// sweepStaleUploads deletes temp files left by uploads that were interrupted (crash,
// restart) before they were renamed into place. Only files older than maxAge are
// removed, so an upload in progress in another process is not touched.
func sweepStaleUploads(maxAge time.Duration) {
	matches, err := filepath.Glob(filepath.Join(uploadDir, uploadTempPrefix+"*"))
	if err != nil {
		return
	}
	cutoff := time.Now().Add(-maxAge)
	for _, m := range matches {
		info, err := os.Stat(m)
		if err != nil || info.IsDir() || info.ModTime().After(cutoff) {
			continue
		}
		if err := os.Remove(m); err != nil {
			log.Printf("sweepStaleUploads: cannot remove %s: %v", m, err)
		}
	}
}

// POST /api/files/upload
func UploadFile(c *gin.Context) {
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่พบข้อมูลไฟล์"})
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowedExts := map[string]bool{
		".pdf":  true,
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".doc":  true,
		".docx": true,
		".xls":  true,
		".xlsx": true,
	}
	if !allowedExts[ext] {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รองรับเฉพาะไฟล์ PDF, รูปภาพ (JPG, PNG), Word หรือ Excel เท่านั้น"})
		return
	}

	if header.Size > 20<<20 { // 20MB
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ขนาดไฟล์ต้องไม่เกิน 20MB"})
		return
	}

	// Validate actual file content bytes using http.DetectContentType on first 512 bytes
	buf := make([]byte, 512)
	n, readErr := file.Read(buf)
	if readErr != nil && readErr != io.EOF {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไม่สามารถอ่านข้อมูลไฟล์ได้"})
		return
	}
	detectedMIME := http.DetectContentType(buf[:n])
	if seeker, ok := file.(io.Seeker); ok {
		if _, err := seeker.Seek(0, io.SeekStart); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ไม่สามารถอ่านข้อมูลไฟล์ได้"})
			return
		}
	}

	switch ext {
	case ".jpg", ".jpeg":
		if detectedMIME != "image/jpeg" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เนื้อหาไฟล์ไม่ตรงกับนามสกุล JPG/JPEG"})
			return
		}
	case ".png":
		if detectedMIME != "image/png" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เนื้อหาไฟล์ไม่ตรงกับนามสกุล PNG"})
			return
		}
	case ".pdf":
		if detectedMIME != "application/pdf" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เนื้อหาไฟล์ไม่ตรงกับนามสกุล PDF"})
			return
		}
		if err := utils.IsSafePDF(file); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
			return
		}
		if seeker, ok := file.(io.Seeker); ok {
			_, _ = seeker.Seek(0, io.SeekStart)
		}
	case ".docx", ".xlsx":
		if detectedMIME != "application/zip" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เนื้อหาไฟล์ไม่ตรงกับนามสกุล Word/Excel (.docx/.xlsx)"})
			return
		}
	case ".doc", ".xls":
		if detectedMIME != "application/octet-stream" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "เนื้อหาไฟล์ไม่ตรงกับนามสกุล Word/Excel (.doc/.xls)"})
			return
		}
	}

	token, err := generateFileToken()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "สร้างรหัสไฟล์ไม่สำเร็จ"})
		return
	}
	filename := token + ext
	savePath := filepath.Join(uploadDir, filename)

	// Write to a temp file and rename it into place only after every check passes. An
	// interrupted upload then leaves only a temp file, which DownloadFile never serves
	// and the startup sweep removes, instead of a partial file under a real token name.
	out, err := os.CreateTemp(uploadDir, uploadTempPrefix+"*")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}
	tmpPath := out.Name()
	committed := false
	defer func() {
		out.Close()
		if !committed {
			os.Remove(tmpPath)
		}
	}()

	digest := sha256.New()
	if _, err := io.Copy(io.MultiWriter(out, digest), file); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}
	if err := out.Close(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}

	// ── AI Security Layer (Google Magika) ──────────────────────────
	// Scan the uploaded file to verify its REAL content type
	switch ext {
	case ".pdf":
		if err := utils.IsValidPDF(tmpPath); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success":        false,
				"message":        "ระบบตรวจพบความผิดปกติ: " + err.Error(),
				"security_alert": true,
			})
			return
		}
	case ".doc", ".docx", ".xls", ".xlsx":
		// General check for Office documents to ensure they are not unknown/executable
		label, err := utils.IdentifyFileType(tmpPath)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success":        false,
				"message":        "ไม่สามารถตรวจสอบความปลอดภัยของไฟล์เอกสารได้",
				"security_alert": true,
			})
			return
		}
		if label == "unknown" || label == "executable" {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ไฟล์ไม่ปลอดภัยหรือเป็นไฟล์ประหาร (executable)"})
			return
		}
	}
	// ──────────────────────────────────────────────────────────────

	if err := os.Rename(tmpPath, savePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}
	committed = true

	uploaderID, _, _ := middleware.GetClaims(c)
	uploadRecord := models.FileUpload{
		ContentHash:  hex.EncodeToString(digest.Sum(nil)),
		Token:        token,
		UploadedBy:   uploaderID,
		OriginalName: header.Filename,
		StoragePath:  savePath,
		Ext:          ext,
		SizeBytes:    header.Size,
		Status:       "STAGED",
	}
	if err := db.DB.Create(&uploadRecord).Error; err != nil {
		os.Remove(savePath)
		log.Printf("UploadFile: cannot record uploader for %s: %v", token, err)
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"token":   token,
		"name":    header.Filename,
		"ext":     ext,
	})
}

// GetFileVersionHistory godoc
// @Summary      ดึงประวัติเวอร์ชันไฟล์ของคำสั่ง
// @Description  ดึงประวัติการอัปโหลดและปรับปรุงเวอร์ชันไฟล์ทั้งหมดของคำสั่งที่ระบุ (ตรวจสอบสิทธิ์การเข้าถึงคำสั่งก่อนส่งข้อมูล)
// @Tags         ไฟล์และเอกสารแนบ
// @Produce      json
// @Param        orderId  path      string  true  "รหัสคำสั่ง (UUID)"
// @Success      200      {object}  FileVersionHistoryResponse  "รายการประวัติเวอร์ชันไฟล์"
// @Failure      401      {object}  ErrorResponse               "ยังไม่ได้เข้าสู่ระบบ"
// @Failure      403      {object}  ErrorResponse               "ไม่มีสิทธิ์เข้าถึงคำสั่งนี้"
// @Failure      500      {object}  ErrorResponse               "ดึงประวัติไฟล์ไม่สำเร็จ"
// @Security     CookieAuth
// @Router       /files/history/{orderId} [get]
func GetFileVersionHistory(c *gin.Context) {
	orderID := c.Param("orderId")
	if !verifyOrderAccess(c, orderID) {
		return
	}
	var history []models.FileLog
	if err := db.DB.Where("order_id = ?", orderID).Order("version DESC").Find(&history).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงประวัติไฟล์ไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": history})
}

func generateFileToken() (string, error) {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// canDownloadFile decides whether the caller may read the file behind token. Allowed: ADMIN,
// the uploader, anyone for an active document template, or anyone who can access an order
// that references the token (main file, attachments, version history, info-request responses).
func canDownloadFile(c *gin.Context, token string) bool {
	userID, role, groupID := middleware.GetClaims(c)
	if role == models.RoleAdmin {
		return true
	}

	var uploads int64
	if err := db.DB.Model(&models.FileUpload{}).
		Where("token = ? AND uploaded_by = ? AND (status = ? OR ?)", token, userID, "STAGED", role != models.RoleHead).Count(&uploads).Error; err == nil && uploads > 0 {
		return true
	}

	if role == models.RoleAgency {
		if agencyID := middleware.GetAgencyID(c); agencyID != nil && *agencyID != "" {
			var draftMatches int64
			if err := db.DB.Model(&models.OrderDraft{}).
				Where("owner_scope = ? AND unit_id = ? AND submitted_at IS NULL AND deleted_at IS NULL AND payload::text LIKE ?", "AGENCY", *agencyID, "%"+token+"%").
				Count(&draftMatches).Error; err == nil && draftMatches > 0 {
				return true
			}
		}
	} else if role == models.RoleAdmin || role == models.RoleHead || hasClerkPrivilege(role, groupID) {
		dq := db.DB.Model(&models.OrderDraft{}).
			Where("owner_scope = ? AND submitted_at IS NULL AND deleted_at IS NULL AND payload::text LIKE ?", "OTEPC", "%"+token+"%")
		if role == models.RoleHead {
			dq = dq.Where("group_id = ? AND (unit_id IS NULL OR unit_id IN (SELECT id FROM agencies WHERE group_id = ? AND deleted_at IS NULL))", groupID, groupID)
		} else if role != models.RoleAdmin {
			if groupID != nil && *groupID != "" {
				dq = dq.Where("(created_by_id = ? OR group_id = ?)", userID, *groupID)
			} else {
				dq = dq.Where("created_by_id = ?", userID)
			}
		}
		var draftMatches int64
		if err := dq.Count(&draftMatches).Error; err == nil && draftMatches > 0 {
			return true
		}
	}

	var templates int64
	if err := db.DB.Model(&models.DocumentTemplate{}).
		Where("file_token = ? AND is_active = true", token).Count(&templates).Error; err == nil && templates > 0 {
		return true
	}

	needle, err := json.Marshal([]string{token})
	if err != nil {
		return false
	}
	var orderIDs []string
	if err := db.DB.Model(&models.Order{}).
		Where("main_file_token = ? OR attachment_tokens @> ?::jsonb", token, string(needle)).
		Pluck("id", &orderIDs).Error; err != nil {
		log.Printf("canDownloadFile: order lookup failed: %v", err)
		return false
	}
	var logOrderIDs []string
	if err := db.DB.Model(&models.FileLog{}).Where("file_token = ?", token).
		Pluck("order_id", &logOrderIDs).Error; err == nil {
		orderIDs = append(orderIDs, logOrderIDs...)
	}
	var reqOrderIDs []string
	if err := db.DB.Model(&models.OrderInfoRequest{}).
		Where("response_attachment_tokens @> ?::jsonb", string(needle)).
		Pluck("order_id", &reqOrderIDs).Error; err == nil {
		orderIDs = append(orderIDs, reqOrderIDs...)
	}
	if len(orderIDs) == 0 {
		return false
	}

	var orders []models.Order
	if err := db.DB.Where("id IN ?", orderIDs).Find(&orders).Error; err != nil {
		log.Printf("canDownloadFile: order load failed: %v", err)
		return false
	}
	for i := range orders {
		if orderAccessDenial(c, &orders[i], userID, role, groupID) == "" {
			return true
		}
	}
	return false
}

// resolveUploadStoragePath resolves a DB storage_path only if it points to an existing
// regular non-temp file strictly contained inside baseDir (after resolving symlinks).
func resolveUploadStoragePath(baseDir, storagePath string) (string, bool) {
	trimmed := strings.TrimSpace(storagePath)
	if trimmed == "" {
		return "", false
	}
	baseAbs, err := filepath.Abs(baseDir)
	if err != nil {
		return "", false
	}
	realBase, err := filepath.EvalSymlinks(baseAbs)
	if err != nil {
		return "", false
	}
	cleaned := filepath.Clean(filepath.FromSlash(trimmed))
	candidate := cleaned
	if !filepath.IsAbs(cleaned) {
		candidate = filepath.Join(filepath.Dir(baseAbs), cleaned)
	}
	realTarget, err := filepath.EvalSymlinks(candidate)
	if err != nil {
		return "", false
	}
	if strings.HasPrefix(filepath.Base(realTarget), uploadTempPrefix) {
		return "", false
	}
	info, err := os.Stat(realTarget)
	if err != nil || !info.Mode().IsRegular() {
		return "", false
	}
	rel, err := filepath.Rel(realBase, realTarget)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel) {
		return "", false
	}
	return realTarget, true
}

// GET /api/files/download/:token
// FileStreamAPI: Supports both direct download and inline streaming for PDF Viewers
func DownloadFile(c *gin.Context) {
	token := c.Param("token")

	// The token is interpolated into a glob pattern: accept only the exact format produced
	// by generateFileToken so glob metacharacters (* ? [ ]) can never match other files.
	if !fileTokenPattern.MatchString(token) {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อมูลไฟล์ในระบบ"})
		return
	}

	if !canDownloadFile(c, token) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึงไฟล์นี้"})
		return
	}

	// Find file by token prefix (any extension), falling back to DB storage_path (e.g., seeded orders)
	var filePath string
	files, _ := filepath.Glob(filepath.Join(uploadDir, token+".*"))
	if len(files) > 0 {
		filePath = files[0]
	} else {
		var upload models.FileUpload
		if err := db.DB.Where("token = ? AND deleted_at IS NULL AND status NOT IN ?", token, []string{"PURGED", "PURGING"}).First(&upload).Error; err == nil {
			if resolved, ok := resolveUploadStoragePath(uploadDir, upload.StoragePath); ok {
				filePath = resolved
			}
		}
	}
	if filePath == "" {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อมูลไฟล์ในระบบ"})
		return
	}
	ext := strings.ToLower(filepath.Ext(filePath))

	contentType := "application/octet-stream"
	switch ext {
	case ".pdf":
		contentType = "application/pdf"
	case ".jpg", ".jpeg":
		contentType = "image/jpeg"
	case ".png":
		contentType = "image/png"
	case ".doc", ".docx":
		contentType = "application/msword"
	case ".xls", ".xlsx":
		contentType = "application/vnd.ms-excel"
	}

	c.Header("Content-Type", contentType)
	// Documents are access-controlled per request: never let the browser/proxies keep a copy.
	c.Header("Cache-Control", "no-store")

	// Always an attachment: documents are never rendered inline from the API origin. The
	// frontend previews them from a local blob: URL instead.
	shortToken := token
	if len(shortToken) > 8 {
		shortToken = shortToken[:8]
	}
	c.Header("Content-Disposition", "attachment; filename=\"ocmd-file-"+shortToken+ext+"\"")

	c.File(filePath)
}

// MarkFilesLinked marks uploaded file tokens as LINKED to an order inside a transaction.
func MarkFilesLinked(tx *gorm.DB, orderID string, mainToken *string, attachmentTokens []string) error {
	tokens := make([]string, 0, 1+len(attachmentTokens))
	if mainToken != nil && strings.TrimSpace(*mainToken) != "" {
		tokens = append(tokens, strings.TrimSpace(*mainToken))
	}
	for _, t := range attachmentTokens {
		if trimmed := strings.TrimSpace(t); trimmed != "" {
			tokens = append(tokens, trimmed)
		}
	}
	if len(tokens) == 0 {
		return nil
	}
	if err := lockUploads(tx, tokens); err != nil {
		return err
	}
	return tx.Model(&models.FileUpload{}).
		Where("token IN ? AND deleted_at IS NULL", tokens).
		Updates(map[string]any{
			"status":   "LINKED",
			"order_id": orderID,
		}).Error
}

// POST /api/files/:token/clear — marks a staged file as CLEARED while keeping it on disk for quarterly Admin audit.
func ClearUploadedFile(c *gin.Context) {
	token := c.Param("token")
	if !fileTokenPattern.MatchString(token) {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "รหัสไฟล์ไม่ถูกต้อง"})
		return
	}

	var input struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&input)
	reason := strings.TrimSpace(input.Reason)
	if reason == "" {
		reason = "USER_CLEARED"
	}
	if len(reason) > 100 {
		reason = reason[:100]
	}

	var record models.FileUpload
	if err := db.DB.Where("token = ? AND deleted_at IS NULL", token).First(&record).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"success": true})
		return
	}

	userID, role, _ := middleware.GetClaims(c)
	if role != models.RoleAdmin && record.UploadedBy != userID {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์จัดการไฟล์นี้"})
		return
	}

	if record.Status == "LINKED" || record.Status == "PURGING" {
		c.JSON(http.StatusConflict, gin.H{"success": false, "message": "ไฟล์ถูกผูกกับคำสั่งในระบบแล้ว"})
		return
	}
	if record.Status == "PURGED" {
		c.JSON(http.StatusOK, gin.H{"success": true})
		return
	}

	now := time.Now()
	if err := db.DB.Model(&record).Where("status IN ?", []string{"STAGED", "CLEARED"}).Updates(map[string]any{
		"status":        "CLEARED",
		"cleared_at":    &now,
		"cleared_by_id": userID,
		"clear_reason":  reason,
	}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกสถานะไฟล์ไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true})
}

// GET /api/admin/orphan-files — lists unlinked/cleared/purged files for quarterly Admin audit.
func ListOrphanFiles(c *gin.Context) {
	statusFilter := strings.ToUpper(strings.TrimSpace(c.Query("status")))
	yearStr := strings.TrimSpace(c.Query("year"))
	quarterStr := strings.TrimSpace(c.Query("quarter"))
	search := strings.TrimSpace(c.Query("search"))

	query := db.DB.Model(&models.FileUpload{}).Where(unreferenced).
		Preload("Uploader").
		Preload("ClearedBy").
		Preload("PurgedBy").
		Where("deleted_at IS NULL AND status != ?", "LINKED")

	switch statusFilter {
	case "STAGED", "CLEARED", "PURGED":
		query = query.Where("status = ?", statusFilter)
	default:
		query = query.Where("status IN ?", []string{"STAGED", "CLEARED", "PURGING"})
	}

	if yearStr != "" {
		if y, err := strconv.Atoi(yearStr); err == nil && y > 2000 {
			if y > 2400 {
				y -= 543
			}
			startMonth := time.January
			endMonth := time.December
			endDay := 31
			if q, qErr := strconv.Atoi(quarterStr); qErr == nil && q >= 1 && q <= 4 {
				startMonth = time.Month((q-1)*3 + 1)
				endMonth = time.Month(q * 3)
				endDay = time.Date(y, endMonth+1, 0, 0, 0, 0, 0, time.Local).Day()
			}
			start := time.Date(y, startMonth, 1, 0, 0, 0, 0, time.Local)
			end := time.Date(y, endMonth, endDay, 23, 59, 59, 999999999, time.Local)
			query = query.Where("created_at BETWEEN ? AND ?", start, end)
		}
	}

	if search != "" {
		like := "%" + search + "%"
		query = query.Where("original_name ILIKE ? OR token ILIKE ? OR storage_path ILIKE ?", like, like, like)
	}

	var rows []models.FileUpload
	if err := query.Order("created_at DESC").Find(&rows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงรายการไฟล์ค้างไม่สำเร็จ"})
		return
	}

	var stagedCount, clearedCount, purgedCount, totalReclaimableBytes int64
	if err := db.DB.Model(&models.FileUpload{}).Where(unreferenced).Where("deleted_at IS NULL AND status = ?", "STAGED").Count(&stagedCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "นับจำนวนไฟล์ค้างไม่สำเร็จ"})
		return
	}
	if err := db.DB.Model(&models.FileUpload{}).Where(unreferenced).Where("deleted_at IS NULL AND status = ?", "CLEARED").Count(&clearedCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "นับจำนวนไฟล์ที่ถูกล้างไม่สำเร็จ"})
		return
	}
	if err := db.DB.Model(&models.FileUpload{}).Where(unreferenced).Where("deleted_at IS NULL AND status = ?", "PURGED").Count(&purgedCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "นับจำนวนไฟล์ที่ลบถาวรไม่สำเร็จ"})
		return
	}
	if err := db.DB.Model(&models.FileUpload{}).Where(unreferenced).
		Select("COALESCE(SUM(size_bytes), 0)").
		Where("deleted_at IS NULL AND status IN ?", []string{"STAGED", "CLEARED", "PURGING"}).
		Scan(&totalReclaimableBytes).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "คำนวณขนาดไฟล์ค้างไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    rows,
		"summary": gin.H{
			"stagedCount":           stagedCount,
			"clearedCount":          clearedCount,
			"purgedCount":           purgedCount,
			"totalReclaimableBytes": totalReclaimableBytes,
		},
	})
}

// POST /api/admin/orphan-files/purge — permanently deletes selected unlinked/cleared physical files.
func PurgeOrphanFiles(c *gin.Context) {
	var input struct {
		IDs []string `json:"ids" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil || len(input.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "กรุณาเลือกรายการไฟล์ที่ต้องการลบ"})
		return
	}

	userID, _, _ := middleware.GetClaims(c)
	failed := []string{}
	var bytes int64
	for _, id := range input.IDs {
		size, err := purgeUpload(id, userID)
		if err != nil {
			log.Printf("purge %s: %v", id, err)
			failed = append(failed, id)
			continue
		}
		bytes += size
	}
	count := len(input.IDs) - len(failed)
	c.JSON(200, gin.H{"success": len(failed) == 0, "failedIds": failed, "purgedCount": count, "reclaimedBytes": bytes, "message": fmt.Sprintf("สำเร็จ %d ไฟล์ ไม่สำเร็จ %d ไฟล์", count, len(failed))})
}

const unreferenced = `NOT EXISTS (SELECT 1 FROM orders o WHERE o.deleted_at IS NULL AND
 (o.main_file_token=file_uploads.token OR o.attachment_tokens @> jsonb_build_array(file_uploads.token)))
 AND NOT EXISTS (SELECT 1 FROM order_drafts d WHERE d.deleted_at IS NULL AND d.submitted_at IS NULL AND strpos(d.payload::text,file_uploads.token)>0)
 AND NOT EXISTS (SELECT 1 FROM order_info_requests r WHERE r.deleted_at IS NULL AND r.response_attachment_tokens @> jsonb_build_array(file_uploads.token))
 AND NOT EXISTS (SELECT 1 FROM file_logs l WHERE l.deleted_at IS NULL AND l.file_token=file_uploads.token)
 AND NOT EXISTS (SELECT 1 FROM document_templates t WHERE t.deleted_at IS NULL AND t.file_token=file_uploads.token)`

// Writers take the same locks as purge. Legacy attachments may predate upload tracking.
func lockUploads(tx *gorm.DB, tokens []string) error {
	if len(tokens) == 0 {
		return nil
	}
	var files []models.FileUpload
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("token IN ?", tokens).Order("token").Find(&files).Error; err != nil {
		return err
	}
	for _, f := range files {
		if f.Status == "PURGING" || f.Status == "PURGED" {
			return errors.New("attachment unavailable")
		}
	}
	return nil
}

func withDraftFiles(payload string, save func(*gorm.DB) error) error {
	var data any
	if err := json.Unmarshal([]byte(payload), &data); err != nil {
		return err
	}
	var tokens []string
	var collect func(any)
	collect = func(v any) {
		switch value := v.(type) {
		case string:
			if fileTokenPattern.MatchString(value) {
				tokens = append(tokens, value)
			}
		case []any:
			for _, item := range value {
				collect(item)
			}
		case map[string]any:
			for _, item := range value {
				collect(item)
			}
		}
	}
	collect(data)
	return db.DB.Transaction(func(tx *gorm.DB) error {
		if err := lockUploads(tx, tokens); err != nil {
			return err
		}
		return save(tx)
	})
}

func purgeUpload(id, userID string) (int64, error) {
	var file models.FileUpload
	err := db.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&file, "id = ? AND status IN ?", id, []string{"STAGED", "CLEARED", "PURGING"}).Error; err != nil {
			return err
		}
		// A separate statement gets a fresh snapshot after waiting on a concurrent writer.
		res := tx.Model(&file).Where(unreferenced).Update("status", "PURGING")
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return errors.New("file in use")
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	if !fileTokenPattern.MatchString(file.Token) {
		return 0, errors.New("invalid token")
	}
	paths, err := filepath.Glob(filepath.Join(uploadDir, file.Token+".*"))
	if err != nil {
		return 0, err
	}
	for _, path := range paths {
		if err := os.Remove(path); err != nil && !os.IsNotExist(err) {
			return 0, err
		}
	}
	// A failed audit or commit leaves PURGING visible for an idempotent retry.
	err = db.DB.Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&file).Where("status = ?", "PURGING").Updates(map[string]any{"status": "PURGED", "purged_at": time.Now(), "purged_by_id": userID})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return errors.New("already finalized")
		}
		details := "uploadId=" + file.ID
		return tx.Create(&models.Log{UserID: &userID, Action: "ORPHAN_FILES_PURGED", Details: &details}).Error
	})
	return file.SizeBytes, err
}
