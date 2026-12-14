package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/ocmdpt/backend/models"
)

func TestRequireRolesMultiRole(t *testing.T) {
	gin.SetMode(gin.TestMode)

	runCheck := func(primary models.Role, roles []models.Role, allowed ...models.Role) int {
		w := httptest.NewRecorder()
		c, r := gin.CreateTestContext(w)
		r.GET("/test", func(c *gin.Context) {
			c.Set(CtxRole, primary)
			c.Set(CtxRoles, roles)
			c.Next()
		}, RequireRoles(allowed...), func(c *gin.Context) {
			c.Status(http.StatusOK)
		})
		c.Request = httptest.NewRequest(http.MethodGet, "/test", nil)
		r.ServeHTTP(w, c.Request)
		return w.Code
	}

	if code := runCheck(models.RoleClerk, []models.Role{models.RoleClerk, models.RoleStaff}, models.RoleStaff); code != http.StatusOK {
		t.Fatalf("dual CLERK+STAFF on STAFF route got %d, want 200", code)
	}

	if code := runCheck(models.RoleAgency, []models.Role{models.RoleAgency}, models.RoleStaff, models.RoleClerk); code != http.StatusForbidden {
		t.Fatalf("AGENCY on STAFF/CLERK route got %d, want 403", code)
	}
}

func TestSessionScopeChanges(t *testing.T) {
	a, b := "group1", "group2"
	u := models.User{Role: models.RoleStaff, ExtraRoles: models.RoleList{models.RoleHead}, GroupID: &a}
	token := JWTClaims{Role: u.Role, Roles: u.AllRoles(), GroupID: &a}
	if !sessionCurrent(&token, &u) || scopeRole(u.Role, u.AllRoles()) != models.RoleHead {
		t.Fatal("secondary HEAD must use group scope")
	}
	u.GroupID = &b
	if sessionCurrent(&token, &u) {
		t.Fatal("accepted old group")
	}
	u.GroupID = &a
	u.Role = models.RoleHead
	u.ExtraRoles = models.RoleList{models.RoleStaff}
	if sessionCurrent(&token, &u) {
		t.Fatal("accepted old primary role")
	}
	u.ExtraRoles = models.RoleList{models.RoleAdmin}
	if scopeRole(u.Role, u.AllRoles()) != models.RoleAdmin {
		t.Fatal("admin scope")
	}
}
