package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
)

// ListOrderTypes godoc
func ListOrderTypes(c *gin.Context) {
	var types []models.OrderType
	if err := db.DB.Where("is_active = ?", true).Order("sort_order ASC, created_at ASC").Find(&types).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ดึงข้อมูลไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": types})
}

// CreateOrderType godoc
func CreateOrderType(c *gin.Context) {
	var input models.OrderType
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	if input.SortOrder == 0 {
		var maxSort int
		if err := db.DB.Model(&models.OrderType{}).Select("COALESCE(MAX(sort_order), 0)").Scan(&maxSort).Error; err == nil {
			input.SortOrder = maxSort + 1
		}
	}

	if err := db.DB.Create(&input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "บันทึกไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"success": true, "data": input})
}

// UpdateOrderType godoc
func UpdateOrderType(c *gin.Context) {
	id := c.Param("id")
	var input models.OrderType
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ข้อมูลไม่ถูกต้อง"})
		return
	}

	if err := db.DB.Model(&models.OrderType{}).Where("id = ?", id).Updates(input).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "อัปเดตไม่สำเร็จ"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true})
}

// DeleteOrderType godoc (Soft deactivate)
func DeleteOrderType(c *gin.Context) {
	id := c.Param("id")
	if err := db.DB.Model(&models.OrderType{}).Where("id = ?", id).Update("is_active", false).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "ลบไม่สำเร็จ"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

// SetupOrderTypeRoutes adds routes to the router
func SetupOrderTypeRoutes(r *gin.RouterGroup) {
	ot := r.Group("/order-types", middleware.Auth())
	{
		ot.GET("", ListOrderTypes)
		ot.POST("", middleware.RequireRoles(models.RoleAdmin, models.RoleHead), CreateOrderType)
		ot.PUT("/:id", middleware.RequireRoles(models.RoleAdmin, models.RoleHead), UpdateOrderType)
		ot.DELETE("/:id", middleware.RequireRoles(models.RoleAdmin, models.RoleHead), DeleteOrderType)
	}
}
