package middleware

import (
	"testing"
	"time"

	"github.com/ocmdpt/backend/models"
)

func putTicket(id string, exp time.Time) {
	wsTickets.Lock()
	wsTickets.m[id] = wsTicket{userID: "u1", role: models.RoleClerk, expires: exp}
	wsTickets.Unlock()
}

func TestWSTicketSingleUse(t *testing.T) {
	putTicket("a", time.Now().Add(time.Minute))
	if _, ok := consumeWSTicket("a"); !ok {
		t.Fatal("first use should succeed")
	}
	if _, ok := consumeWSTicket("a"); ok {
		t.Fatal("second use must fail")
	}
}

func TestWSTicketExpired(t *testing.T) {
	putTicket("b", time.Now().Add(-time.Second))
	if _, ok := consumeWSTicket("b"); ok {
		t.Fatal("expired ticket must be rejected")
	}
	wsTickets.Lock()
	_, still := wsTickets.m["b"]
	wsTickets.Unlock()
	if still {
		t.Fatal("expired ticket must be removed")
	}
}

func TestWSTicketUnknown(t *testing.T) {
	if _, ok := consumeWSTicket("nope"); ok {
		t.Fatal("unknown ticket must be rejected")
	}
}
