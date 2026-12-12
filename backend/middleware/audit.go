package middleware

import (
	"bytes"
	"io"
	"log"
	"net/http"
	"runtime/debug"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
)

type bodyLogWriter struct {
	gin.ResponseWriter
	body *bytes.Buffer
}

func (w bodyLogWriter) Write(b []byte) (int, error) {
	w.body.Write(b)
	return w.ResponseWriter.Write(b)
}

func Audit() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		traceID := uuid.New().String()
		c.Set("TraceID", traceID)

		// 1. Capture Request Body
		var requestBody []byte
		if c.Request.Body != nil {
			requestBody, _ = io.ReadAll(c.Request.Body)
			c.Request.Body = io.NopCloser(bytes.NewBuffer(requestBody))
		}

		// 2. Capture Response Body
		blw := &bodyLogWriter{body: bytes.NewBufferString(""), ResponseWriter: c.Writer}
		c.Writer = blw

		// 3. Deferred Audit Save & Panic Recovery
		defer func() {
			duration := time.Since(start).Milliseconds()
			status := c.Writer.Status()
			userID, _, _ := GetClaims(c)

			// Use nil for unauthenticated requests — empty string is invalid uuid
			var userIDPtr *string
			if userID != "" {
				userIDPtr = &userID
			}

			logEntry := models.Log{
				TraceID:   traceID,
				UserID:    userIDPtr,
				Action:    c.HandlerName(),
				Method:    c.Request.Method,
				Path:      c.Request.URL.Path,
				Status:    status,
				IP:        c.ClientIP(),
				UserAgent: c.Request.UserAgent(),
				Request:   string(requestBody),
				Response:  blw.body.String(),
				Duration:  duration,
			}

			// Handle Panics (System/Network Exceptions)
			if err := recover(); err != nil {
				logEntry.Status = http.StatusInternalServerError
				logEntry.Error = string(debug.Stack())
				
				// Standardized Masked Response - ONLY if not already written
				if !c.Writer.Written() {
					c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
						"success": false,
						"message": "ระบบไม่สามารถประมวลผลคำขอได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
						"traceId": traceID,
					})
				} else {
					// If already written, we can't send JSON, just log it.
					log.Printf("[PANIC RECOVERED] TraceID: %s, Error: %v", traceID, err)
				}
			}

			// Save to Database Asynchronously
			go func(l models.Log) {
				db.DB.Create(&l)
			}(logEntry)
		}()

		c.Next()
	}
}
