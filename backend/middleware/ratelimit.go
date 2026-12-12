package middleware

import (
	"net/http"
	"sync"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/config"
	"golang.org/x/time/rate"
)

type IPRateLimiter struct {
	ips map[string]*rate.Limiter
	mu  *sync.RWMutex
	r   rate.Limit
	b   int
}

func NewIPRateLimiter(r rate.Limit, b int) *IPRateLimiter {
	return &IPRateLimiter{
		ips: make(map[string]*rate.Limiter),
		mu:  &sync.RWMutex{},
		r:   r,
		b:   b,
	}
}

func (i *IPRateLimiter) GetLimiter(ip string) *rate.Limiter {
	i.mu.Lock()
	defer i.mu.Unlock()

	limiter, exists := i.ips[ip]
	if !exists {
		limiter = rate.NewLimiter(i.r, i.b)
		i.ips[ip] = limiter
	}

	return limiter
}

// Production keeps the strict per-IP limit. Outside production (NODE_ENV != "production") every
// request reaches the API through the Next dev proxy from one IP, so the limit is relaxed to let
// testing proceed. Re-check the production values (and trusted-proxy / real client IP) before go-live.
const (
	prodRatePerSecond = 5
	prodBurst         = 10
	devRatePerSecond  = 100
	devBurst          = 200
)

func RateLimit() gin.HandlerFunc {
	r, b := rate.Limit(prodRatePerSecond), prodBurst
	if config.C.Env != "production" {
		r, b = devRatePerSecond, devBurst
	}
	limiter := NewIPRateLimiter(r, b)
	return func(c *gin.Context) {
		if !limiter.GetLimiter(c.ClientIP()).Allow() {
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"success": false,
				"message": "มีการเรียกใช้งานถี่เกินไป กรุณารอสักครู่",
			})
			return
		}
		c.Next()
	}
}
