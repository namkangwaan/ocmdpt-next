package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/config"
	"golang.org/x/time/rate"
)

type ipLimiterEntry struct {
	limiter  *rate.Limiter
	lastSeen time.Time
}

type IPRateLimiter struct {
	ips map[string]*ipLimiterEntry
	mu  *sync.Mutex
	r   rate.Limit
	b   int
}

const (
	limiterTTL             = 15 * time.Minute
	limiterCleanupInterval = 5 * time.Minute
)

func NewIPRateLimiter(r rate.Limit, b int) *IPRateLimiter {
	rl := &IPRateLimiter{
		ips: make(map[string]*ipLimiterEntry),
		mu:  &sync.Mutex{},
		r:   r,
		b:   b,
	}
	go rl.cleanupLoop()
	return rl
}

func (i *IPRateLimiter) cleanupLoop() {
	ticker := time.NewTicker(limiterCleanupInterval)
	defer ticker.Stop()
	for range ticker.C {
		cutoff := time.Now().Add(-limiterTTL)
		i.mu.Lock()
		for ip, entry := range i.ips {
			if entry.lastSeen.Before(cutoff) {
				delete(i.ips, ip)
			}
		}
		i.mu.Unlock()
	}
}

func (i *IPRateLimiter) GetLimiter(ip string) *rate.Limiter {
	i.mu.Lock()
	defer i.mu.Unlock()

	now := time.Now()
	entry, exists := i.ips[ip]
	if !exists {
		entry = &ipLimiterEntry{
			limiter:  rate.NewLimiter(i.r, i.b),
			lastSeen: now,
		}
		i.ips[ip] = entry
		return entry.limiter
	}

	entry.lastSeen = now
	return entry.limiter
}

// Production keeps the strict per-IP limit. Outside production (NODE_ENV != "production") every
// request reaches the API through the Next dev proxy from one IP, so the limit is relaxed to let
// testing proceed. Re-check the production values (and trusted-proxy / real client IP) before go-live.
const (
	prodRatePerSecond     = 5
	prodBurst             = 10
	devRatePerSecond      = 100
	devBurst              = 200
	prodAuthRatePerSecond = 0.2 // ~12 auth attempts/min per IP
	prodAuthBurst         = 5
	devAuthRatePerSecond  = 20
	devAuthBurst          = 30
)

func RateLimitWithConfig(r rate.Limit, b int, message string) gin.HandlerFunc {
	limiter := NewIPRateLimiter(r, b)
	return func(c *gin.Context) {
		if !limiter.GetLimiter(c.ClientIP()).Allow() {
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"success": false,
				"message": message,
			})
			return
		}
		c.Next()
	}
}

func RateLimit() gin.HandlerFunc {
	r, b := rate.Limit(prodRatePerSecond), prodBurst
	if config.C.Env != "production" {
		r, b = devRatePerSecond, devBurst
	}
	if config.C.RateLimitRPS > 0 {
		r = rate.Limit(config.C.RateLimitRPS)
	}
	if config.C.RateLimitBurst > 0 {
		b = config.C.RateLimitBurst
	}
	return RateLimitWithConfig(r, b, "มีการเรียกใช้งานถี่เกินไป กรุณารอสักครู่")
}

// AuthRateLimit applies a stricter per-IP rate limit for login and password reset endpoints.
func AuthRateLimit() gin.HandlerFunc {
	r, b := rate.Limit(prodAuthRatePerSecond), prodAuthBurst
	if config.C.Env != "production" {
		r, b = devAuthRatePerSecond, devAuthBurst
	}
	return RateLimitWithConfig(r, b, "มีการพยายามเข้าสู่ระบบหรือรีเซ็ตรหัสผ่านถี่เกินไป กรุณารอสักครู่")
}
