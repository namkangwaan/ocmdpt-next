package middleware

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/models"
)

// WebSocket tickets: a browser cannot set headers on a WebSocket upgrade, and the API may be
// on a different host than the frontend (so the cookie is not sent). Instead of exposing the
// access JWT, an authenticated client exchanges its session for a short-lived, single-use
// ticket and passes that in the /ws URL. The ticket is useless after one upgrade or 30 seconds.

const (
	wsTicketTTL     = 30 * time.Second
	wsTicketMaxLive = 10000
)

var ErrWSTicketsFull = errors.New("too many pending websocket tickets")

type wsTicket struct {
	userID     string
	role       models.Role
	groupID    *string
	agencyID   *string
	mustChange bool
	expires    time.Time
}

var wsTickets = struct {
	sync.Mutex
	m map[string]wsTicket
}{m: make(map[string]wsTicket)}

// IssueWSTicket creates a ticket for the caller already authenticated by Auth().
func IssueWSTicket(c *gin.Context) (string, error) {
	userID, role, groupID := GetClaims(c)
	mustChange, _ := c.Get(CtxMustChange)
	mc, _ := mustChange.(bool)

	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	id := hex.EncodeToString(raw)

	now := time.Now()
	wsTickets.Lock()
	defer wsTickets.Unlock()
	if len(wsTickets.m) >= wsTicketMaxLive {
		for k, t := range wsTickets.m {
			if now.After(t.expires) {
				delete(wsTickets.m, k)
			}
		}
		if len(wsTickets.m) >= wsTicketMaxLive {
			return "", ErrWSTicketsFull
		}
	}
	wsTickets.m[id] = wsTicket{
		userID:     userID,
		role:       role,
		groupID:    groupID,
		agencyID:   GetAgencyID(c),
		mustChange: mc,
		expires:    now.Add(wsTicketTTL),
	}
	return id, nil
}

func consumeWSTicket(id string) (wsTicket, bool) {
	wsTickets.Lock()
	defer wsTickets.Unlock()
	t, ok := wsTickets.m[id]
	if !ok {
		return wsTicket{}, false
	}
	delete(wsTickets.m, id) // single use
	if time.Now().After(t.expires) {
		return wsTicket{}, false
	}
	return t, true
}

// WSAuth authenticates the /ws upgrade: with ?ticket= (single use), otherwise with the normal
// cookie / Authorization header flow. The access JWT is never accepted from the query string.
func WSAuth() gin.HandlerFunc {
	normal := Auth()
	return func(c *gin.Context) {
		id := c.Query("ticket")
		if id == "" {
			normal(c)
			return
		}
		t, ok := consumeWSTicket(id)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "ticket ไม่ถูกต้องหรือหมดอายุ"})
			c.Abort()
			return
		}
		c.Set(CtxUserID, t.userID)
		c.Set(CtxRole, t.role)
		c.Set(CtxGroupID, t.groupID)
		c.Set(CtxAgencyID, t.agencyID)
		c.Set(CtxMustChange, t.mustChange)
		c.Next()
	}
}
