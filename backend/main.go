package main

import (
	"log"
	"net/http"
	"os"
	"runtime"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/handlers"
	"github.com/ocmdpt/backend/middleware"
	"github.com/ocmdpt/backend/models"
	"github.com/ocmdpt/backend/ws"

	_ "github.com/ocmdpt/backend/docs"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
)

// @title           oCMD Platform API
// @version         1.61
// @description     API สำหรับระบบกำกับ ติดตาม ตรวจสอบ การบริหารงานบุคคล (สำนักงาน ก.ค.ศ.) — อนุญาตให้เข้าถึงเอกสาร Swagger เฉพาะผู้ดูแลระบบ (ADMIN) ที่ผ่านการยืนยันตัวตนแล้วเท่านั้น
// @termsOfService  http://swagger.io/terms/

// @contact.name   API Support
// @contact.url    https://www.otepc.go.th
// @contact.email  support@otepc.go.th

// @license.name  Apache 2.0
// @license.url   http://www.apache.org/licenses/LICENSE-2.0.html

// @BasePath  /api

// @securityDefinitions.apikey CookieAuth
// @in header
// @name Cookie
// @description ยืนยันตัวตนอัตโนมัติผ่าน HttpOnly Cookie (access_token) หลังเข้าสู่ระบบด้วยบทบาท ADMIN

// @securityDefinitions.apikey ApiKeyAuth
// @in header
// @name Authorization
// @description ยืนยันตัวตนด้วย Header ในรูปแบบ "Bearer <access_token>"

func main() {
	// Load .env if present (ignored in production where env vars are set directly)
	_ = godotenv.Load()

	config.Load()

	// Ensure Go scheduler uses all available CPU cores unless GOMAXPROCS is explicitly set
	if os.Getenv("GOMAXPROCS") == "" {
		runtime.GOMAXPROCS(runtime.NumCPU())
	}
	log.Printf("Runtime parallel config: GOMAXPROCS=%d NumCPU=%d", runtime.GOMAXPROCS(0), runtime.NumCPU())

	if config.C.Env == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	db.Connect()
	handlers.InitFileUploads()

	go ws.H.Run()

	r := gin.Default()
	if config.C.Env == "production" {
		_ = r.SetTrustedProxies([]string{"127.0.0.1", "::1"})
	} else {
		_ = r.SetTrustedProxies([]string{"127.0.0.1", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"})
	}

	// ── Global Middlewares ───────────────────────────────────────────
	// 0. Security Headers (defense-in-depth: nosniff, clickjacking, referrer)
	r.Use(func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "SAMEORIGIN") // Allow framing on same origin
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		// Relax CSP slightly to allow inline styles/scripts often used by Swagger
		c.Header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;")
		c.Next()
	})

	// 1. Audit & Exception Handling (Traceability)
	r.Use(middleware.Audit())

	// 2. Rate Limiting (Security & Stability)
	r.Use(middleware.RateLimit())

	// 3. Request body limit (DoS prevention)
	r.Use(func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 10<<20) // 10MB
		c.Next()
	})

	// 2. CORS
	r.Use(middleware.CORS())

	// 3. CSRF Protection (Standard mitigation for cookie-based auth)
	// Checks for a custom header or a trusted Origin for all state-changing requests.
	r.Use(func(c *gin.Context) {
		if c.Request.Method != "GET" && c.Request.Method != "OPTIONS" && c.Request.Method != "HEAD" {
			// 1. Allow if custom header exists
			if c.GetHeader("X-Requested-With") != "" || c.GetHeader("X-OCMDPT-CSRF") != "" {
				c.Next()
				return
			}
			// 2. Allow if Origin/Referer matches our AppURL (Trusted frontend)
			origin := c.GetHeader("Origin")
			if origin == "" {
				origin = c.GetHeader("Referer")
			}
			if origin != "" && (origin == config.C.AppURL || origin == "http://localhost:3000") {
				c.Next()
				return
			}

			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "CSRF protection: missing required header or untrusted origin"})
			c.Abort()
			return
		}
		c.Next()
	})

	// ── Health check ─────────────────────────────────────────────────
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	// ── Swagger Documentation ───────────────────────────────────────
	// Accessible by ADMIN only (must authenticate via JWT cookie/header first)
	r.GET("/swagger/*any", middleware.Auth(), func(c *gin.Context) {
		_, role, _ := middleware.GetClaims(c)
		if role != models.RoleAdmin {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"message": "อนุญาตให้เข้าถึง Swagger API Documentation เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้น",
			})
			c.Abort()
			return
		}
		ginSwagger.WrapHandler(swaggerFiles.Handler)(c)
	})

	// ── WebSocket ─────────────────────────────────────────────────────
	r.GET("/ws", middleware.WSAuth(), func(c *gin.Context) {
		userID, role, groupID := middleware.GetClaims(c)
		gid := ""
		if groupID != nil {
			gid = *groupID
		}
		ws.ServeWS(c.Writer, c.Request, userID, gid, string(role))
	})

	// ── API routes ────────────────────────────────────────────────────
	api := r.Group("/api")
	public := api.Group("/public")
	{
		public.GET("/scorecard", handlers.PublicScorecard)
		public.GET("/orders", handlers.PublicOrdersDrilldown)
		public.GET("/reports/monthly-survey", handlers.PublicMonthlySurveyReport)
	}

	// Auth — public endpoints (with stricter anti-brute-force rate limiting)
	authRateLimit := middleware.AuthRateLimit()
	auth := api.Group("/auth")
	{
		auth.POST("/login", authRateLimit, handlers.Login)
		auth.POST("/logout", handlers.Logout)
		auth.POST("/forgot-password", authRateLimit, handlers.ForgotPassword)
		auth.POST("/reset-password", authRateLimit, handlers.ResetPassword)
		auth.GET("/me", middleware.Auth(), handlers.Me)
		auth.POST("/ws-ticket", middleware.Auth(), handlers.WSTicket)
		auth.POST("/change-password", middleware.Auth(), handlers.ChangePassword)
		auth.PUT("/profile", middleware.Auth(), handlers.UpdateProfile)
	}

	// Config — authenticated, any role
	cfg := api.Group("/config", middleware.Auth())
	{
		cfg.GET("/agencies", handlers.ListAgencies)
		cfg.GET("/groups", handlers.ListGroups)
		cfg.GET("/statuses", handlers.ListStatuses)
		cfg.GET("/order-types", handlers.ListOrderTypes)
		cfg.GET("/witthayatana", handlers.GetWitthayatanaConfig)
		cfg.GET("/order-subjects", handlers.GetOrderSubjects)
		cfg.GET("/document-categories", handlers.GetDocumentCategories)
		cfg.GET("/menu-permissions", handlers.GetMenuPermissions)
	}

	handlers.SetupOrderTypeRoutes(api)

	// Orders — authenticated
	orders := api.Group("/orders", middleware.Auth())
	{
		orders.GET("", handlers.ListOrders)
		orders.GET("/sla", middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead), handlers.GetSLAOverview)
		orders.POST("",
			middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead, models.RoleClerk, models.RoleStaff, models.RoleAgency),
			handlers.CreateOrder,
		)
		orders.GET("/:id", handlers.GetOrder)
		orders.PUT("/:id",
			middleware.RequireRoles(models.RoleAdmin, models.RoleHead, models.RoleClerk, models.RoleStaff, models.RoleAgency),
			handlers.UpdateOrder,
		)
		orders.DELETE("/:id",
			middleware.RequireRoles(models.RoleAdmin, models.RoleHead, models.RoleAgency),
			handlers.DeleteOrder,
		)
		orders.GET("/:id/notes", handlers.GetOrderNotes)
		orders.POST("/:id/notes", handlers.CreateOrderNote)
		orders.DELETE("/:id/notes/:noteId", handlers.DeleteOrderNote)
		orders.GET("/:id/info-requests", handlers.ListOrderInfoRequests)
		orders.POST("/:id/info-requests", handlers.CreateInfoRequest)
		orders.POST("/:id/info-requests/:reqId/review",
			middleware.RequireRoles(models.RoleHead, models.RoleAdmin),
			handlers.ReviewInfoRequest,
		)
		orders.POST("/:id/info-requests/:reqId/respond",
			middleware.RequireRoles(models.RoleAgency),
			handlers.RespondInfoRequest,
		)
		orders.PATCH("/:id/status",
			middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead, models.RoleStaff),
			handlers.UpdateOrderStatus,
		)
		orders.POST("/:id/receive",
			middleware.RequireRoles(models.RoleAdmin, models.RoleHead, models.RoleClerk, models.RoleStaff),
			handlers.ReceiveOrder,
		)
	}

	// Tasks — authenticated
	tasks := api.Group("/tasks", middleware.Auth())
	{
		tasks.GET("", handlers.GetMyTasks)
		tasks.GET("/unassigned", handlers.GetUnassignedOrders)
		tasks.GET("/assignable", handlers.GetAssignableStaff)
		tasks.POST("/assign",
			middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead),
			handlers.AssignTask,
		)
		tasks.POST("/:id/accept", handlers.AcceptTask)
	}

	// Staff-Agency mappings — authenticated
	staffAgencies := api.Group("/staff-agencies", middleware.Auth())
	{
		staffAgencies.GET("", handlers.ListStaffAgencies)
		staffAgencies.POST("/bulk-assign",
			middleware.RequireRoles(models.RoleAdmin, models.RoleHead),
			handlers.BulkAssignStaffAgencies,
		)
	}

	// Users — admin only (read for HEAD too)
	users := api.Group("/users", middleware.Auth())
	{
		users.GET("",
			middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead, models.RoleStaff),
			handlers.ListUsers,
		)
		users.GET("/group-stats",
			middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead),
			handlers.GetGroupStaffStats,
		)
		users.GET("/:id",
			middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead, models.RoleStaff),
			handlers.GetUser,
		)
		users.POST("",
			middleware.RequireRoles(models.RoleAdmin),
			handlers.CreateUser,
		)
		users.PUT("/:id",
			middleware.RequireRoles(models.RoleAdmin),
			handlers.UpdateUser,
		)
		users.DELETE("/:id",
			middleware.RequireRoles(models.RoleAdmin),
			handlers.DeleteUser,
		)
		users.POST("/:id/reset-password",
			middleware.RequireRoles(models.RoleAdmin, models.RoleHead, models.RoleStaff),
			handlers.ResetUserPassword,
		)
		users.POST("/:id/send-reset-link",
			middleware.RequireRoles(models.RoleAdmin, models.RoleHead, models.RoleStaff),
			handlers.SendResetPasswordLink,
		)
		users.POST("/:id/disable-2fa",
			middleware.RequireRoles(models.RoleAdmin),
			handlers.DisableUser2FA,
		)
		users.POST("/:id/unlock",
			middleware.RequireRoles(models.RoleAdmin),
			handlers.UnlockUser,
		)
	}

	// Dashboard / Summary Report — ADMIN, DIRECTOR, HEAD, CLERK, STAFF (scoped per role)
	api.GET("/actions", middleware.Auth(), handlers.ListActions)
	api.GET("/reports/summary",
		middleware.Auth(),
		middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead, models.RoleClerk, models.RoleStaff),
		handlers.SummaryReport,
	)

	// Monthly Fiscal-Year Survey Report — ADMIN, DIRECTOR, HEAD, STAFF
	api.GET("/reports/monthly-survey",
		middleware.Auth(),
		middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead, models.RoleStaff),
		handlers.MonthlySurveyReport,
	)

	// Reports — HEAD+
	reports := api.Group("/reports",
		middleware.Auth(),
		middleware.RequireRoles(models.RoleAdmin, models.RoleDirector, models.RoleHead),
	)
	{
		reports.GET("/progress", handlers.ProgressReport)
	}

	feedback := api.Group("/feedback", middleware.Auth())
	{
		feedback.GET("", middleware.RequireRoles(models.RoleAdmin), handlers.ListFeedback)
		feedback.POST("", handlers.SubmitFeedback)
		feedback.DELETE("/:id", middleware.RequireRoles(models.RoleAdmin), handlers.DeleteFeedback)
		feedback.PUT("/:id", middleware.RequireRoles(models.RoleAdmin), handlers.UpdateFeedback)
	}

	// ── Admin Management Suite ──────────────────────────────────────
	admin := api.Group("/admin", middleware.Auth(), middleware.RequireRoles(models.RoleAdmin))
	{
		admin.GET("/logs", handlers.GetAuditLogs)
		admin.GET("/settings", handlers.GetSettings)
		admin.PUT("/settings", handlers.UpdateSettings)
		admin.GET("/roles", handlers.GetRoleGroups)
		admin.PATCH("/roles/:id/permissions", handlers.UpdateRolePermissions)
		admin.PUT("/menu-permissions", handlers.UpdateMenuPermissions)
		admin.GET("/metrics", handlers.GetAppMetrics)
		admin.GET("/orphan-files", handlers.ListOrphanFiles)
		admin.POST("/orphan-files/purge", handlers.PurgeOrphanFiles)
		admin.GET("/api-clients", handlers.GetAPIClients)
		admin.POST("/api-clients", handlers.CreateAPIClient)
		admin.DELETE("/api-clients/:id", handlers.DeleteAPIClient)
		admin.PUT("/api-clients/:id", handlers.UpdateAPIClient)
		admin.POST("/api-clients/:id/renew", handlers.RenewAPIClient)

		// Document Templates
		admin.GET("/templates", handlers.ListTemplates)
		admin.POST("/templates", handlers.CreateTemplate)
		admin.PUT("/templates/:id", handlers.UpdateTemplate)
		admin.DELETE("/templates/:id", handlers.DeleteTemplate)

		// Organizations
		admin.GET("/agencies", handlers.ListAgenciesAdmin)
		admin.POST("/agencies", handlers.CreateAgency)
		admin.PUT("/agencies/:id", handlers.UpdateAgency)
		admin.DELETE("/agencies/:id", handlers.DeleteAgency)
		admin.POST("/agencies/bulk-assign", handlers.BulkAssignAgencies)
		admin.POST("/groups", handlers.CreateGroup)
		admin.POST("/groups/agent-cleanup", handlers.AgentCleanupGroups)
		admin.PUT("/groups/:id", handlers.UpdateGroup)
		admin.DELETE("/groups/:id", handlers.DeleteGroup)
		admin.POST("/users/bulk-assign", handlers.BulkAssignUsers)
		admin.GET("/witthayatana", handlers.AdminListWitthayatana)
		admin.POST("/witthayatana/positions", handlers.CreatePosition)
		admin.PUT("/witthayatana/positions/:id", handlers.UpdatePosition)
		admin.DELETE("/witthayatana/positions/:id", handlers.DeletePosition)
		admin.POST("/witthayatana/standings", handlers.CreateStanding)
		admin.PUT("/witthayatana/standings/:id", handlers.UpdateStanding)
		admin.DELETE("/witthayatana/standings/:id", handlers.DeleteStanding)
		admin.PUT("/witthayatana/links", handlers.UpdatePositionStandings)
		admin.GET("/order-subjects", handlers.AdminListOrderSubjects)
		admin.POST("/order-subjects", handlers.CreateOrderSubject)
		admin.PUT("/order-subjects/:id", handlers.UpdateOrderSubject)
		admin.DELETE("/order-subjects/:id", handlers.DeleteOrderSubject)
		admin.GET("/document-categories", handlers.AdminListDocumentCategories)
		admin.POST("/document-categories", handlers.CreateDocumentCategory)
		admin.PUT("/document-categories/:id", handlers.UpdateDocumentCategory)
		admin.DELETE("/document-categories/:id", handlers.DeleteDocumentCategory)
	}

	// Files — authenticated
	files := api.Group("/files", middleware.Auth())
	{
		files.POST("/upload", handlers.UploadFile)
		files.POST("/:token/clear", handlers.ClearUploadedFile)
		files.GET("/download/:token", handlers.DownloadFile)
		files.GET("/history/:orderId", handlers.GetFileVersionHistory)
	}

	// Order Drafts (JSONB staging) — AGENCY & OTEPC clerks (handler checks clerk privilege for STAFF)
	orderDrafts := api.Group("/order-drafts",
		middleware.Auth(),
		middleware.RequireRoles(
			models.RoleAgency,
			models.RoleClerk,
			models.RoleHead,
			models.RoleAdmin,
			models.RoleStaff,
		),
	)
	{
		orderDrafts.GET("", handlers.ListOrderDrafts)
		orderDrafts.GET("/:id", handlers.GetOrderDraft)
		orderDrafts.POST("", handlers.CreateOrderDraft)
		orderDrafts.PUT("/:id", handlers.UpdateOrderDraft)
		orderDrafts.DELETE("/:id", handlers.DeleteOrderDraft)
		orderDrafts.POST("/precheck", handlers.PrecheckOrders)
		orderDrafts.POST("/:id/submit", handlers.SubmitDraft)
		orderDrafts.POST("/:id/complete", handlers.CompleteOrderDraft)
	}

	// Annotations — authenticated
	annotations := api.Group("/annotations", middleware.Auth())
	{
		annotations.GET("/:fileToken", handlers.GetAnnotations)
		annotations.POST("", handlers.SaveAnnotation)
		annotations.DELETE("/:id", handlers.DeleteAnnotation)
	}

	// Notifications — authenticated
	notifications := api.Group("/notifications", middleware.Auth())
	{
		notifications.GET("", handlers.ListNotifications)
		notifications.PATCH("/:id/read", handlers.MarkNotificationRead)
		notifications.PATCH("/read-all", handlers.MarkAllNotificationsRead)
		notifications.DELETE("", handlers.ClearNotifications)
		notifications.POST("/subscribe", handlers.SubscribePush)
	}

	api.GET("/info-requests/pending",
		middleware.Auth(),
		middleware.RequireRoles(models.RoleHead, models.RoleAdmin, models.RoleDirector),
		handlers.ListPendingInfoRequests,
	)

	// PDPA Compliance
	pdpa := api.Group("/pdpa", middleware.Auth())
	{
		pdpa.POST("/log-view", handlers.LogPDPAView)
	}

	// ── Specialized Analytics & Calendar ───────────────────────────
	api.GET("/analytics/strategic", middleware.Auth(), middleware.RequireRoles(models.RoleAdmin, models.RoleDirector), handlers.GetStrategicInsights)
	api.GET("/calendar/events", middleware.Auth(), handlers.GetCalendarEvents)

	// ── Infrastructure Hardening ──────────────────────────────────────
	// Create custom http.Server to set timeouts and limits (DoS prevention)
	srv := &http.Server{
		Addr:              ":" + config.C.Port,
		Handler:           r,
		ReadHeaderTimeout: 10 * time.Second, // Prevent Slowloris
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		MaxHeaderBytes:    1 << 20, // 1MB
	}

	log.Printf("🚀 oCMDPT backend listening on %s [%s]", srv.Addr, config.C.Env)

	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("server error: %v", err)
	}
}
