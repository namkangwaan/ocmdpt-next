package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/utils"
)

// ExportOfficialDoc godoc
// @Summary      ส่งออกข้อมูลเข้า Template หนังสือราชการ
// @Description  นำข้อมูลคำสั่งไปใส่ในไฟล์ Word (.docx) ที่จัดเลย์เอาต์แบบ "กระจายแบบไทย" ไว้แล้ว
// @Tags         Reports
// @Param        id   path      string  true  "Order UUID"
// @Success      200  {object}  map[string]interface{} "Data payload for templater"
// @Router       /reports/export-payload/{id} [get]
func GetDocumentExportPayload(c *gin.Context) {
	id := c.Param("id")
	var order models.Order
	if err := db.DB.Preload("Unit").First(&order, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "order not found"})
		return
	}

	// Prepare Thai Numbers & Data
	// In a real production scenario, the frontend or a separate microservice
	// would take this JSON and use 'docxtemplater' to merge with the .dotx file.
	payload := gin.H{
		"order_no":      utils.ToArabicOrThai(order.OrderCode, true), // Uses the Thai numeral rule we set
		"subject":       order.Subject,
		"unit_name":     order.Unit.UnitName,
		"date_official": utils.FormatThaiDateLong(order.CreatedAt),
		"year_be":       utils.ToArabicOrThai(time.Now().Year()+543, true),
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": payload})
}
