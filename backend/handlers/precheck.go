package handlers

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

type SubmissionResult struct {
	Success     bool      `json:"success"`
	Codes       []string  `json:"codes"`
	SubmittedAt time.Time `json:"submittedAt"`
}

type precheckItem struct {
	OrderNo       string `json:"orderNo"`
	OrderDate     string `json:"orderDate"`
	MainFileToken string `json:"mainFileToken"`
}
type precheckInput struct {
	UnitID           string         `json:"unitId" binding:"required,uuid"`
	DocumentCategory string         `json:"documentCategory" binding:"required"`
	Items            []precheckItem `json:"items" binding:"required,min=1"`
}
type itemCheck struct {
	NumberRepeated  bool `json:"numberRepeated"`
	FileRepeated    bool `json:"fileRepeated"`
	FileUnavailable bool `json:"fileUnavailable"`
}
type precheckResponse struct {
	Success  bool        `json:"success"`
	Checks   []itemCheck `json:"checks"`
	UnitName string      `json:"unitName"`
}

func documentKey(number, date string) string {
	number = strings.ToLower(strings.Join(strings.Fields(number), ""))
	if number == "" || date == "" {
		return ""
	}
	return date + "|" + number
}

// PrecheckOrders godoc
// @Summary ตรวจเลขที่ วันที่ และไฟล์หลักซ้ำเฉพาะในหน่วยงานที่เลือกตามสิทธิ์
// @Description คืนผลตามลำดับชุด รายการซ้ำเป็นคำเตือน ไม่เปิดเผยเอกสารเดิม
// @Tags Orders
// @Security ApiKeyAuth
// @Accept json
// @Produce json
// @Param body body precheckInput true "Document sets"
// @Success 200 {object} precheckResponse
// @Failure 400 {object} ErrorResponse
// @Failure 403 {object} ErrorResponse
// @Failure 500 {object} ErrorResponse
// @Router /order-drafts/precheck [post]
func PrecheckOrders(c *gin.Context) {
	caller, ok := requireDraftAccess(c)
	if !ok {
		return
	}
	var input precheckInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(400, gin.H{"success": false, "message": "กรุณาตรวจสอบหน่วยงานและชุดเอกสาร"})
		return
	}
	category, valid := normalizeDocumentCategory(input.DocumentCategory)
	if !valid ||
		(caller.role == models.RoleAgency && (caller.agencyID == nil || *caller.agencyID != input.UnitID)) ||
		(caller.role != models.RoleAgency && caller.role != models.RoleAdmin && (caller.groupID == nil || *caller.groupID == "")) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่สามารถตรวจสอบเอกสารของหน่วยงานนี้"})
		return
	}
	fail := func() {
		c.JSON(500, gin.H{"success": false, "message": "ตรวจสอบเอกสารไม่สำเร็จ กรุณาลองใหม่"})
	}
	var agency models.Agency
	agencyQuery := db.DB.Select("id", "unit_name").Where("id = ?", input.UnitID)
	if caller.role != models.RoleAdmin && caller.role != models.RoleAgency {
		agencyQuery = agencyQuery.Where("group_id = ?", caller.groupID)
	}
	if err := agencyQuery.First(&agency).Error; err != nil {
		c.JSON(403, gin.H{"success": false, "message": "ไม่พบหน่วยงานที่เข้าถึงได้"})
		return
	}
	tokens := []string{}
	dates := []string{}
	numbers := map[string]int{}
	for i, item := range input.Items {
		date, err := parseFlexibleDate(item.OrderDate)
		if err != nil || date == nil {
			c.JSON(400, gin.H{"success": false, "message": "วันที่เอกสารไม่ถูกต้อง"})
			return
		}
		day := date.Format(time.DateOnly)
		input.Items[i].OrderDate = day
		dates = append(dates, day)
		numbers[documentKey(item.OrderNo, day)]++
		tokens = append(tokens, item.MainFileToken)
	}
	// Look up the selected uploads once. Shared drafts may have another uploader.
	var uploads []models.FileUpload
	if err := db.DB.Select("token", "content_hash", "uploaded_by").Where("token IN ? AND status IN ?", tokens, []string{"STAGED", "LINKED"}).Find(&uploads).Error; err != nil {
		fail()
		return
	}
	hashes := map[string]string{}
	var digests []string
	for _, f := range uploads {
		if f.UploadedBy == caller.userID || canDownloadFile(c, f.Token) {
			hashes[f.Token] = f.ContentHash
			if f.ContentHash != "" {
				digests = append(digests, f.ContentHash)
			}
		}
	}
	var matches []struct{ OrderNo, Day, MainFileToken, ContentHash, DocumentCategory string }
	q := db.DB.Model(&models.Order{}).
		Joins("JOIN agencies ON agencies.id=orders.unit_id AND agencies.deleted_at IS NULL").
		Joins("LEFT JOIN file_uploads f ON f.token=orders.main_file_token AND f.deleted_at IS NULL").
		Where("orders.unit_id = ? AND orders.deleted_at IS NULL", input.UnitID)
	q = scopeOrdersQuery(q, caller.userID, caller.role, caller.groupID, middleware.GetAgencyID(c), "")
	daySQL := "to_char(orders.order_date AT TIME ZONE 'UTC','YYYY-MM-DD')"
	if err := q.Select("orders.document_category, orders.order_no, "+daySQL+" AS day, orders.main_file_token, f.content_hash").
		Where("((orders.document_category = ? AND "+daySQL+" IN ?) OR orders.main_file_token IN ? OR f.content_hash IN ?)", category, dates, tokens, digests).
		Scan(&matches).Error; err != nil {
		fail()
		return
	}

	fileCounts := map[string]int{}
	for _, token := range tokens {
		fileCounts[token]++
		if digest := hashes[token]; digest != "" {
			fileCounts["hash:"+digest]++
		}
	}
	for _, m := range matches {
		if m.DocumentCategory == string(category) {
			numbers[documentKey(m.OrderNo, m.Day)]++
		}
		fileCounts[m.MainFileToken]++
		if m.ContentHash != "" {
			fileCounts["hash:"+m.ContentHash]++
		}
	}
	result := precheckResponse{Success: true, UnitName: agency.UnitName}
	for _, item := range input.Items {
		key := documentKey(item.OrderNo, item.OrderDate)
		digest, available := hashes[item.MainFileToken]
		result.Checks = append(result.Checks, itemCheck{
			NumberRepeated:  key != "" && numbers[key] > 1,
			FileRepeated:    available && (fileCounts[item.MainFileToken] > 1 || digest != "" && fileCounts["hash:"+digest] > 1),
			FileUnavailable: !available,
		})
	}
	c.JSON(http.StatusOK, result)
}
