package middleware

import (
	"github.com/ocmdpt/backend/db"
	"net/http"
	"slices"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/ocmdpt/backend/config"
	"github.com/ocmdpt/backend/models"
)

type JWTClaims struct {
	UserID             string        `json:"userId"`
	Role               models.Role   `json:"role"`
	Roles              []models.Role `json:"roles,omitempty"`
	GroupID            *string       `json:"groupId"`
	GroupName          *string       `json:"groupName,omitempty"`
	AgencyID           *string       `json:"agencyId,omitempty"`
	MustChangePassword bool          `json:"mustChangePassword"`
	jwt.RegisteredClaims
}

const (
	CtxUserID     = "userId"
	CtxRole       = "role"
	CtxRoles      = "roles"
	CtxGroupID    = "groupId"
	CtxAgencyID   = "agencyId"
	CtxMustChange = "mustChangePassword"
)

func scopeRole(primary models.Role, roles []models.Role) models.Role {
	for _, r := range []models.Role{models.RoleAdmin, models.RoleDirector, models.RoleHead} {
		if slices.Contains(roles, r) {
			return r
		}
	}
	return primary
}

func sameID(a, b *string) bool { return a == nil && b == nil || a != nil && b != nil && *a == *b }

func sessionCurrent(claims *JWTClaims, u *models.User) bool {
	return claims.Role == u.Role && slices.Equal(claims.Roles, u.AllRoles()) &&
		sameID(claims.GroupID, u.GroupID) && sameID(claims.AgencyID, u.AgencyID) && claims.MustChangePassword == u.MustChangePassword
}

// Auth validates the JWT from the access_token cookie or Authorization header.
func Auth() gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenStr := ""

		// Try cookie first
		if cookie, err := c.Cookie("access_token"); err == nil {
			tokenStr = cookie
		} else if auth := c.GetHeader("Authorization"); strings.HasPrefix(auth, "Bearer ") {
			// Authorization header (e.g. mobile clients)
			tokenStr = strings.TrimPrefix(auth, "Bearer ")
		}

		if tokenStr == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "กรุณาเข้าสู่ระบบ"})
			c.Abort()
			return
		}

		claims := &JWTClaims{}
		// ── Secret Rotation Logic ──────────────────────────────
		// 1. Try CURRENT secret
		token, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
			return []byte(config.C.JWTSecret), nil
		})

		// 2. If failed and OLD secret exists, try OLD secret
		if (err != nil || !token.Valid) && config.C.JWTSecretOld != "" {
			token, err = jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
				return []byte(config.C.JWTSecretOld), nil
			})
		}
		// ────────────────────────────────────────────────────────

		if err != nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "Token ไม่ถูกต้องหรือหมดอายุ"})
			c.Abort()
			return
		}

		var current models.User
		if err := db.DB.Select("id", "role", "extra_roles", "agency_id", "group_id", "must_change_password").Where("id = ? AND is_active = true AND deleted_at IS NULL", claims.UserID).First(&current).Error; err != nil {
			c.AbortWithStatusJSON(401, gin.H{"success": false, "message": "กรุณาเข้าสู่ระบบใหม่"})
			return
		}
		if !sessionCurrent(claims, &current) {
			if c.FullPath() != "/api/auth/me" {
				c.AbortWithStatusJSON(401, gin.H{"success": false, "message": "สิทธิ์เปลี่ยนแปลง กรุณาเข้าสู่ระบบใหม่"})
				return
			}
			c.Set("renewSession", true)
		}
		roles := current.AllRoles()
		scope := scopeRole(current.Role, roles)
		if scope == models.RoleHead && (current.GroupID == nil || *current.GroupID == "") && c.FullPath() != "/api/auth/me" && c.FullPath() != "/api/auth/change-password" {
			c.AbortWithStatusJSON(403, gin.H{"success": false, "message": "ยังไม่ได้กำหนดกลุ่มงาน"})
			return
		}
		c.Set(CtxUserID, current.ID)
		c.Set(CtxRole, scope)
		c.Set(CtxRoles, roles)
		c.Set(CtxGroupID, current.GroupID)
		c.Set(CtxAgencyID, current.AgencyID)
		c.Set(CtxMustChange, current.MustChangePassword)
		c.Next()
	}
}

// GetRoles returns all active RBAC roles carried by the current request.
func GetRoles(c *gin.Context) []models.Role {
	if raw, ok := c.Get(CtxRoles); ok {
		if roles, ok := raw.([]models.Role); ok && len(roles) > 0 {
			return roles
		}
	}
	if r, ok := c.Get(CtxRole); ok {
		if role, ok := r.(models.Role); ok && role != "" {
			return []models.Role{role}
		}
	}
	return nil
}

// HasRole reports whether the caller holds the specified role.
func HasRole(c *gin.Context, target models.Role) bool {
	for _, r := range GetRoles(c) {
		if r == target {
			return true
		}
	}
	return false
}

// HasAnyRole reports whether the caller holds at least one of the specified roles.
func HasAnyRole(c *gin.Context, targets ...models.Role) bool {
	for _, t := range targets {
		if HasRole(c, t) {
			return true
		}
	}
	return false
}

// RequireRoles checks that the authenticated user has at least one of the allowed roles.
func RequireRoles(allowed ...models.Role) gin.HandlerFunc {
	allowedSet := make(map[models.Role]bool, len(allowed))
	for _, r := range allowed {
		allowedSet[r] = true
	}

	return func(c *gin.Context) {
		for _, r := range GetRoles(c) {
			if allowedSet[r] {
				c.Next()
				return
			}
		}
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "ไม่มีสิทธิ์เข้าถึง"})
		c.Abort()
	}
}

// GetClaims is a helper to extract user info from gin context.
func GetClaims(c *gin.Context) (userID string, role models.Role, groupID *string) {
	uid, _ := c.Get(CtxUserID)
	r, _ := c.Get(CtxRole)
	gid, _ := c.Get(CtxGroupID)
	userID, _ = uid.(string)
	role, _ = r.(models.Role)
	groupID, _ = gid.(*string)
	return
}

// GetAgencyID extracts the agencyId claim from gin context (for AGENCY role users).
func GetAgencyID(c *gin.Context) *string {
	aid, _ := c.Get(CtxAgencyID)
	agencyID, _ := aid.(*string)
	return agencyID
}
