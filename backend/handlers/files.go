package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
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

	if _, err := io.Copy(out, file); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}
	if err := out.Close(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไฟล์ไม่สำเร็จ"})
		return
	}

	// ── AI Security Layer (Google Magika) ──────────────────────────
	// Scan the uploaded file to verify its REAL content type
	if ext == ".pdf" {
		if err := utils.IsValidPDF(tmpPath); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success":        false,
				"message":        "ระบบตรวจพบความผิดปกติ: " + err.Error(),
				"security_alert": true,
			})
			return
		}
	} else if ext == ".doc" || ext == ".docx" || ext == ".xls" || ext == ".xlsx" {
		// General check for Office documents to ensure they are not unknown/executable
		label, _ := utils.IdentifyFileType(tmpPath)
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
	if err := db.DB.Create(&models.FileUpload{Token: token, UploadedBy: uploaderID}).Error; err != nil {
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

// GET /api/files/history/:orderId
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
		Where("token = ? AND uploaded_by = ?", token, userID).Count(&uploads).Error; err == nil && uploads > 0 {
		return true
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

	// Find file by token prefix (any extension)
	files, _ := filepath.Glob(filepath.Join(uploadDir, token+".*"))
	if len(files) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "ไม่พบข้อมูลไฟล์ในระบบ"})
		return
	}
	filePath := files[0]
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
