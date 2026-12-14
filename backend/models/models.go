package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ── Base Models for UUID v7 & Soft Delete ──────────────────────────────

type BaseUUID struct {
	ID          string         `gorm:"primaryKey;type:uuid" json:"id"`
	CreatedAt   time.Time      `gorm:"index" json:"createdAt"`
	UpdatedAt   time.Time      `gorm:"index" json:"updatedAt"`
	DeletedAt   gorm.DeletedAt `gorm:"index" json:"-"`
	DeletedByID *string        `gorm:"index" json:"deletedById,omitempty"` // UserID who deleted this
}

// BeforeCreate hook to generate UUID v7
func (base *BaseUUID) BeforeCreate(tx *gorm.DB) error {
	if base.ID == "" {
		id, err := uuid.NewV7()
		if err != nil {
			return err
		}
		base.ID = id.String()
	}
	return nil
}

// ── Enums ──────────────────────────────────────────────────────────────

type Role string

const (
	RoleAdmin    Role = "ADMIN"
	RoleDirector Role = "DIRECTOR"
	RoleHead     Role = "HEAD"
	RoleStaff    Role = "STAFF"
	RoleClerk    Role = "CLERK"
	RoleAgency   Role = "AGENCY"
	RoleSwagger  Role = "SWAGGER"
)

// RoleList stores additional RBAC roles in a PostgreSQL JSONB array.
type RoleList []Role

// Value implements driver.Valuer so GORM writes RoleList as a JSON array string.
func (r RoleList) Value() (driver.Value, error) {
	if len(r) == 0 {
		return "[]", nil
	}
	b, err := json.Marshal([]Role(r))
	if err != nil {
		return nil, err
	}
	return string(b), nil
}

// Scan implements sql.Scanner so GORM reads RoleList from JSONB bytes or string.
func (r *RoleList) Scan(value any) error {
	if value == nil {
		*r = RoleList{}
		return nil
	}
	var bytes []byte
	switch v := value.(type) {
	case []byte:
		bytes = v
	case string:
		bytes = []byte(v)
	default:
		return fmt.Errorf("RoleList.Scan: unsupported type %T", value)
	}
	trimmed := strings.TrimSpace(string(bytes))
	if trimmed == "" || trimmed == "null" {
		*r = RoleList{}
		return nil
	}
	var parsed []Role
	if err := json.Unmarshal([]byte(trimmed), &parsed); err != nil {
		return err
	}
	*r = RoleList(parsed)
	return nil
}

type OrderStatus string

const (
	StatusDraft           OrderStatus = "DRAFT"
	StatusReceived        OrderStatus = "RECEIVED"
	StatusAssigned        OrderStatus = "ASSIGNED"
	StatusAuditing        OrderStatus = "AUDITING"
	StatusAuditFinished   OrderStatus = "AUDIT_FINISHED"
	StatusRequestingInfo  OrderStatus = "REQUESTING_INFO"
	StatusInfoReceived    OrderStatus = "INFO_RECEIVED"
	StatusWaitingApproval OrderStatus = "WAITING_APPROVAL"
	StatusProposed        OrderStatus = "PROPOSED"
)

type OrderType struct {
	BaseUUID
	TypeName    string `json:"typeName"`
	Description string `json:"description"`
	SortOrder   int    `gorm:"default:0;index" json:"sortOrder"`
	IsActive    bool   `gorm:"default:true" json:"isActive"`
}

type DocumentCategory string

const (
	DocCategoryOrder          DocumentCategory = "ORDER"
	DocCategoryRequest        DocumentCategory = "REQUEST"
	DocCategoryMeetingMinutes DocumentCategory = "MEETING_MINUTES"
	DocCategoryOther          DocumentCategory = "OTHER"
)

// OrderCodeCategoryLetter maps a DocumentCategory to the single-letter code used in orderCode.
func OrderCodeCategoryLetter(cat DocumentCategory) string {
	switch cat {
	case DocCategoryOrder:
		return "C"
	case DocCategoryRequest:
		return "R"
	case DocCategoryMeetingMinutes:
		return "E"
	default:
		return "A"
	}
}

var StatusTransitions = map[OrderStatus]OrderStatus{
	StatusDraft:           StatusReceived,
	StatusReceived:        StatusAssigned,
	StatusAssigned:        StatusAuditing,
	StatusAuditing:        StatusAuditFinished,
	StatusAuditFinished:   StatusRequestingInfo,
	StatusRequestingInfo:  StatusInfoReceived,
	StatusInfoReceived:    StatusWaitingApproval,
	StatusWaitingApproval: StatusProposed,
}

func IsValidTransition(from, to OrderStatus) bool {
	// Special allow: HEAD can re-assign or CLERK can resubmit
	if from == StatusReceived && to == StatusAssigned {
		return true
	}
	if from == StatusAssigned && to == StatusAuditing {
		return true
	}

	next, ok := StatusTransitions[from]
	return ok && next == to
}

var StatusLabels = map[OrderStatus]string{
	StatusDraft:           "รอลงทะเบียนรับ",
	StatusReceived:        "รับเรื่อง/รอรับมอบหมาย",
	StatusAssigned:        "มอบหมายงานแล้ว",
	StatusAuditing:        "อยู่ระหว่างตรวจสอบข้อมูล",
	StatusAuditFinished:   "เสร็จสิ้นการตรวจสอบข้อมูล",
	StatusRequestingInfo:  "อยู่ระหว่างขอข้อมูล",
	StatusInfoReceived:    "เสร็จสิ้นการขอข้อมูล",
	StatusWaitingApproval: "ขอความเห็นชอบและรอประชุม",
	StatusProposed:        "เสนอ อ.ก.ค.ศ. แล้ว",
}

// ── Models ─────────────────────────────────────────────────────────────

type Group struct {
	BaseUUID
	GroupName      string `json:"groupName"`
	Description    string `json:"description"`
	AssignmentMode string `gorm:"size:20;default:'AUTO_STAFF'" json:"assignmentMode"` // AUTO_STAFF | HEAD_ASSIGN
	// IsDeleted: null = active, "AGENT" = ลบโดย agent, "<userID>" = ลบโดยผู้ใช้
	IsDeleted *string  `gorm:"column:is_deleted;index" json:"isDeleted,omitempty"`
	Users     []User   `gorm:"foreignKey:GroupID" json:"-"`
	Agencies  []Agency `gorm:"foreignKey:GroupID" json:"-"`
}

type User struct {
	BaseUUID
	Username           string     `gorm:"uniqueIndex;size:50" json:"username"`
	Password           string     `json:"-"`
	Fullname           string     `gorm:"size:200" json:"fullname"`
	TitleTh            string     `gorm:"size:50" json:"titleTh"`
	FirstNameTh        string     `gorm:"size:100" json:"firstNameTh"`
	MiddleNameTh       string     `gorm:"size:100" json:"middleNameTh"`
	LastNameTh         string     `gorm:"size:100" json:"lastNameTh"`
	TitleEn            string     `gorm:"size:50" json:"titleEn"`
	FirstNameEn        string     `gorm:"size:100" json:"firstNameEn"`
	MiddleNameEn       string     `gorm:"size:100" json:"middleNameEn"`
	LastNameEn         string     `gorm:"size:100" json:"lastNameEn"`
	Nickname           string     `gorm:"size:100" json:"nickname"`
	Gender             string     `gorm:"size:30" json:"gender"`
	EmployeeCode       string     `gorm:"size:80" json:"employeeCode"`
	PositionTitle      string     `gorm:"size:150" json:"positionTitle"`
	PersonnelType      string     `gorm:"size:100" json:"personnelType"`
	PositionLevel      string     `gorm:"size:100" json:"positionLevel"`
	Role               Role       `gorm:"index" json:"role"`
	ExtraRoles         RoleList   `gorm:"type:jsonb;default:'[]'" json:"extraRoles"`
	GroupID            *string    `gorm:"index" json:"groupId"`
	Group              *Group     `json:"group,omitempty"`
	AgencyID           *string    `gorm:"index" json:"agencyId"`
	Agency             *Agency    `gorm:"foreignKey:AgencyID" json:"agency,omitempty"`
	AffiliationSource  string     `gorm:"size:20;default:'MANUAL'" json:"affiliationSource"` // MANUAL | EDUID
	IsActive           bool       `gorm:"default:true" json:"isActive"`
	FailedAttempts     int        `gorm:"default:0" json:"failedAttempts"`
	LockedUntil        *time.Time `json:"lockedUntil,omitempty"`
	Email              string     `gorm:"size:255" json:"email"`
	Phone              *string    `gorm:"size:20" json:"phone"`
	TempPassword       *string    `json:"-"`
	TempExpiry         *time.Time `json:"-"`
	MustChangePassword bool       `gorm:"default:false" json:"mustChangePassword"`
	TwoFactorEnabled   bool       `gorm:"default:false" json:"twoFactorEnabled"`
	TwoFactorSecret    *string    `gorm:"size:255" json:"-"`
	PasskeyEnabled     bool       `gorm:"default:false" json:"passkeyEnabled"`
	ResetToken         *string    `json:"-"`
	ResetTokenExpiry   *time.Time `json:"-"`
}

// AllRoles returns the deduplicated slice of the user's primary role and extraRoles.
func (u *User) AllRoles() []Role {
	seen := make(map[Role]bool, 1+len(u.ExtraRoles))
	roles := make([]Role, 0, 1+len(u.ExtraRoles))
	if u.Role != "" {
		seen[u.Role] = true
		roles = append(roles, u.Role)
	}
	for _, r := range u.ExtraRoles {
		if r != "" && !seen[r] {
			seen[r] = true
			roles = append(roles, r)
		}
	}
	return roles
}

// HasRole reports whether target is present in either u.Role or u.ExtraRoles.
func (u *User) HasRole(target Role) bool {
	if target == "" {
		return false
	}
	if u.Role == target {
		return true
	}
	for _, r := range u.ExtraRoles {
		if r == target {
			return true
		}
	}
	return false
}

type Agency struct {
	BaseUUID
	UnitName          string  `json:"unitName"`
	AffiliationCode   string  `json:"affiliationCode"`
	ParentAffiliation string  `gorm:"index" json:"parentAffiliation"` // OBEC, OVEC, NLA, OPS
	ShortName         string  `json:"shortName"`
	GroupID           *string `gorm:"index" json:"groupId"`
	Group             *Group  `json:"group,omitempty"`
	Orders            []Order `gorm:"foreignKey:UnitID" json:"-"`
}

type Order struct {
	BaseUUID
	BatchID             *string          `gorm:"index;size:64" json:"batchId,omitempty"`
	OrderCode           string           `gorm:"uniqueIndex" json:"orderCode"`
	UnitID              string           `gorm:"index" json:"unitId"`
	Unit                Agency           `json:"unit"`
	Affiliation         string           `gorm:"index" json:"affiliation"` // สพฐ, สอศ, สกร, สป.ศธ
	DocumentCategory    DocumentCategory `gorm:"size:64;index;default:'ORDER'" json:"documentCategory"`
	OrderNo             string           `gorm:"size:100;index" json:"orderNo"`
	OrderDate           *time.Time       `gorm:"index" json:"orderDate"`
	Subject             string           `json:"subject"`
	OrderType           string           `gorm:"index" json:"orderType"` // Legacy string field
	OrderTypeID         *string          `gorm:"index" json:"orderTypeId"`
	OrderTypeRef        *OrderType       `gorm:"foreignKey:OrderTypeID" json:"orderTypeRef,omitempty"`
	CriteriaCircular    string           `gorm:"size:50;index" json:"criteriaCircular"` // ว.9/2564, ว.10/2564, ว.11/2564, ว.12/2564
	PersonCount         int              `gorm:"default:1" json:"personCount"`
	Status              OrderStatus      `gorm:"index;default:'DRAFT'" json:"status"`
	Data                string           `gorm:"type:jsonb;default:'{}'" json:"data"`
	WitthayatanaDetails string           `gorm:"type:jsonb;default:'[]'" json:"witthayatanaDetails"`
	AssignedToID        *string          `gorm:"index" json:"assignedToId"`
	AssignedTo          *User            `gorm:"foreignKey:AssignedToID" json:"assignedTo,omitempty"`
	HeadAssignedByID    *string          `gorm:"index" json:"headAssignedById"`
	CreatedByID         *string          `gorm:"index" json:"createdById"`
	CreatedBy           *User            `gorm:"foreignKey:CreatedByID" json:"createdBy,omitempty"`
	GroupID             *string          `gorm:"index" json:"groupId"`

	// SLA & Planning
	DueDate   *time.Time `gorm:"index" json:"dueDate"`
	SLAStatus string     `gorm:"default:'NORMAL'" json:"slaStatus"` // NORMAL, NEAR_DUE, OVERDUE

	// File versioning
	MainFileToken    *string   `gorm:"size:255" json:"mainFileToken"`
	AttachmentTokens []string  `gorm:"type:jsonb;serializer:json" json:"attachmentTokens"`
	FileHistory      []FileLog `gorm:"foreignKey:OrderID" json:"fileHistory,omitempty"`

	StatusHistory []StatusHistory `gorm:"foreignKey:OrderID" json:"statusHistory,omitempty"`
}

// OrderDraft stores uncommitted AGENCY and OTEPC clerk form drafts in a separate
// staging table so the orders table only records completed submissions with accurate timestamps.
type OrderDraft struct {
	BaseUUID
	OwnerScope       string     `gorm:"index;size:20;not null;default:'AGENCY'" json:"ownerScope"` // AGENCY | OTEPC
	GroupID          *string    `gorm:"index" json:"groupId,omitempty"`
	UnitID           *string    `gorm:"index" json:"unitId,omitempty"`
	Unit             *Agency    `gorm:"foreignKey:UnitID" json:"unit,omitempty"`
	CreatedByID      string     `gorm:"index;not null" json:"createdById"`
	CreatedBy        *User      `gorm:"foreignKey:CreatedByID" json:"createdBy,omitempty"`
	UpdatedByID      string     `gorm:"index;not null" json:"updatedById"`
	UpdatedBy        *User      `gorm:"foreignKey:UpdatedByID" json:"updatedBy,omitempty"`
	DocumentCategory string     `gorm:"size:64" json:"documentCategory"`
	OrderType        string     `gorm:"size:120" json:"orderType"`
	BookNoMoe        string     `gorm:"size:120" json:"bookNoMoe"`
	DateMoe          string     `gorm:"size:32" json:"dateMoe"`
	BookNoMission    string     `gorm:"size:120" json:"bookNoMission"`
	DateMission      string     `gorm:"size:32" json:"dateMission"`
	SummarySubject   string     `gorm:"type:text" json:"summarySubject"`
	SetCount         int        `gorm:"default:1" json:"setCount"`
	TotalPersons     int        `gorm:"default:0" json:"totalPersons"`
	Payload          string     `gorm:"type:jsonb;not null;default:'{}'" json:"payload"`
	SubmittedAt      *time.Time `gorm:"index" json:"submittedAt,omitempty"`
	SubmissionHash   string     `json:"-"`
	SubmissionCodes  string     `json:"-"`
	SubmittedBatchID *string    `gorm:"size:64" json:"submittedBatchId,omitempty"`
}

// FileUpload records who uploaded a file token and tracks its lifecycle
// (STAGED -> LINKED / CLEARED / PURGED) for quarterly orphan file audits.
type FileUpload struct {
	ContentHash string `gorm:"size:64;index" json:"-"`
	BaseUUID
	Token        string     `gorm:"size:64;uniqueIndex;not null" json:"token"`
	UploadedBy   string     `gorm:"index;not null" json:"uploadedBy"`
	Uploader     *User      `gorm:"foreignKey:UploadedBy" json:"uploader,omitempty"`
	OriginalName string     `gorm:"size:255" json:"originalName"`
	StoragePath  string     `gorm:"size:500" json:"storagePath"`
	Ext          string     `gorm:"size:20" json:"ext"`
	SizeBytes    int64      `json:"sizeBytes"`
	OrderID      *string    `gorm:"index" json:"orderId,omitempty"`
	Status       string     `gorm:"index;size:20;default:'STAGED'" json:"status"` // STAGED, LINKED, CLEARED, PURGED
	ClearedAt    *time.Time `gorm:"index" json:"clearedAt,omitempty"`
	ClearedByID  *string    `gorm:"index" json:"clearedById,omitempty"`
	ClearedBy    *User      `gorm:"foreignKey:ClearedByID" json:"clearedBy,omitempty"`
	ClearReason  string     `gorm:"size:100" json:"clearReason,omitempty"`
	PurgedAt     *time.Time `json:"purgedAt,omitempty"`
	PurgedByID   *string    `gorm:"index" json:"purgedById,omitempty"`
	PurgedBy     *User      `gorm:"foreignKey:PurgedByID" json:"purgedBy,omitempty"`
}

type FileLog struct {
	BaseUUID
	OrderID   string `gorm:"index" json:"orderId"`
	FileToken string `json:"fileToken"`
	FileName  string `json:"fileName"`
	Version   int    `json:"version"`
	CreatedBy string `json:"createdBy"`
}

type StatusHistory struct {
	BaseUUID
	OrderID    string       `gorm:"index" json:"orderId"`
	Order      Order        `json:"-"`
	FromStatus *OrderStatus `json:"fromStatus"`
	ToStatus   OrderStatus  `gorm:"index" json:"toStatus"`
	ChangedBy  string       `json:"changedBy"`
	Note       *string      `json:"note"`
	// ChangedByUser is filled by handlers for display; it is not stored.
	ChangedByUser *StatusActor `gorm:"-" json:"changedByUser,omitempty"`
}

// StatusActor is the minimal public view of the user who changed a status.
type StatusActor struct {
	Fullname string `json:"fullname"`
	Role     Role   `json:"role"`
}

type Log struct {
	BaseUUID
	TraceID   string  `gorm:"index;size:36" json:"traceId"`
	UserID    *string `gorm:"index" json:"userId"`
	User      *User   `json:"user,omitempty"`
	Action    string  `gorm:"index" json:"action"`
	Method    string  `gorm:"size:10" json:"method"`
	Path      string  `json:"path"`
	Status    int     `json:"status"`
	IP        string  `json:"ip"`
	UserAgent string  `json:"userAgent"`
	Request   string  `gorm:"type:text" json:"request"`
	Response  string  `gorm:"type:text" json:"response"`
	Error     string  `gorm:"type:text" json:"error"`
	Details   *string `gorm:"type:text" json:"details,omitempty"`
	Duration  int64   `json:"durationMs"`
}

type RoleGroup struct {
	BaseUUID
	RoleName    string `json:"roleName"`
	Description string `json:"description"`
	Permissions string `gorm:"type:jsonb" json:"permissions"`
}

type MenuSetting struct {
	ID        string    `gorm:"primaryKey" json:"id"`
	Label     string    `json:"label"`
	Icon      string    `json:"icon"`
	Path      string    `json:"path"`
	SortOrder int       `json:"sortOrder"`
	IsActive  bool      `gorm:"default:true" json:"isActive"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type APIClient struct {
	BaseUUID
	ClientID    string    `gorm:"uniqueIndex;size:50" json:"clientId"`
	SecretKey   string    `json:"-"`
	Name        string    `gorm:"size:100" json:"name"`
	Description string    `json:"description"`
	ExpiredAt   time.Time `json:"expiredAt"`
	IsActive    bool      `gorm:"default:true" json:"isActive"`
	CreatedByID string    `json:"createdById"`
}

type Setting struct {
	Key       string    `gorm:"primaryKey" json:"key"`
	Value     string    `json:"value"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type Annotation struct {
	BaseUUID
	OrderID   string `gorm:"index" json:"orderId"`
	FileToken string `gorm:"index" json:"fileToken"`
	Page      int    `json:"page"`
	Type      string `json:"type"`
	Content   string `json:"content"`
	Data      string `gorm:"type:jsonb" json:"data"`
	CreatedBy string `json:"createdBy"`
}

type PushSubscription struct {
	BaseUUID
	UserID   string `gorm:"index" json:"userId"`
	Endpoint string `gorm:"uniqueIndex" json:"endpoint"`
	P256dh   string `json:"p256dh"`
	Auth     string `json:"auth"`
}

type DocumentTemplate struct {
	BaseUUID
	Name        string `gorm:"size:100" json:"name"`
	Type        string `gorm:"size:50" json:"type"` // e.g. "ORDER", "LETTER"
	Description string `json:"description"`
	FileToken   string `json:"fileToken"`
	Version     int    `gorm:"default:1" json:"version"`
	IsActive    bool   `gorm:"default:true" json:"isActive"`
	CreatedBy   string `json:"createdBy"`
}

type OrderNote struct {
	BaseUUID
	OrderID   string `gorm:"index" json:"orderId"`
	Content   string `gorm:"type:text" json:"content"`
	IsPrivate bool   `gorm:"default:false" json:"isPrivate"` // private = admin/head only
	AuthorID  string `gorm:"index" json:"authorId"`
	Author    *User  `gorm:"foreignKey:AuthorID" json:"author,omitempty"`
}

// StaffAgency maps an OTEPC staff member (User) to a responsible Agency.
type StaffAgency struct {
	BaseUUID
	UserID   string  `gorm:"type:uuid;not null;index" json:"userId"`
	User     *User   `gorm:"foreignKey:UserID" json:"user,omitempty"`
	AgencyID string  `gorm:"type:uuid;not null;index" json:"agencyId"`
	Agency   *Agency `gorm:"foreignKey:AgencyID" json:"agency,omitempty"`
	GroupID  *string `gorm:"type:uuid;index" json:"groupId"`
	Group    *Group  `gorm:"foreignKey:GroupID" json:"group,omitempty"`
}

// PersonnelPosition stores configurable positions (ตำแหน่ง) for Witthayatana orders.
type PersonnelPosition struct {
	BaseUUID
	Name      string `gorm:"uniqueIndex;size:150" json:"name"`
	SortOrder int    `gorm:"default:0;index" json:"sortOrder"`
	IsActive  bool   `gorm:"default:true" json:"isActive"`
}

// AcademicStanding stores configurable academic standings (วิทยฐานะ).
type AcademicStanding struct {
	BaseUUID
	Name      string `gorm:"uniqueIndex;size:150" json:"name"`
	SortOrder int    `gorm:"default:0;index" json:"sortOrder"`
	IsActive  bool   `gorm:"default:true" json:"isActive"`
}

// PositionStanding maps an allowed AcademicStanding to a PersonnelPosition.
type PositionStanding struct {
	BaseUUID
	PositionID string             `gorm:"type:uuid;not null;index" json:"positionId"`
	Position   *PersonnelPosition `gorm:"foreignKey:PositionID" json:"position,omitempty"`
	StandingID string             `gorm:"type:uuid;not null;index" json:"standingId"`
	Standing   *AcademicStanding  `gorm:"foreignKey:StandingID" json:"standing,omitempty"`
}

// OrderSubjectItem stores configurable subject templates (รายการเรื่อง) for CLERK order entry.
type OrderSubjectItem struct {
	BaseUUID
	Name            string `gorm:"uniqueIndex;size:300" json:"name"`
	OrderTypeName   string `gorm:"size:150;index" json:"orderTypeName"`
	DefaultPosition string `gorm:"size:150" json:"defaultPosition"`
	DefaultStanding string `gorm:"size:150" json:"defaultStanding"`
	SortOrder       int    `gorm:"default:0;index" json:"sortOrder"`
	IsActive        bool   `gorm:"default:true" json:"isActive"`
}

// DocumentCategoryItem stores configurable document categories (รูปแบบเอกสาร / หนังสือราชการ).
type DocumentCategoryItem struct {
	BaseUUID
	Code        string `gorm:"uniqueIndex;size:64;not null" json:"code"`
	Name        string `gorm:"size:200;not null" json:"name"`
	Description string `gorm:"size:500" json:"description"`
	SortOrder   int    `gorm:"default:0;index" json:"sortOrder"`
	IsActive    bool   `gorm:"default:true" json:"isActive"`
}

// Notification stores real-time workflow alerts persisted per user.
type Notification struct {
	BaseUUID
	UserID    string     `gorm:"type:uuid;not null;index" json:"userId"`
	OrderID   *string    `gorm:"type:uuid;index" json:"orderId,omitempty"`
	EventType string     `gorm:"size:64;index" json:"eventType"`
	Title     string     `gorm:"size:255;not null" json:"title"`
	Message   string     `gorm:"type:text;not null" json:"message"`
	Type      string     `gorm:"size:20;default:'info'" json:"type"` // info | success | warning
	Link      string     `gorm:"size:255" json:"link"`
	IsRead    bool       `gorm:"default:false;index" json:"isRead"`
	ReadAt    *time.Time `json:"readAt,omitempty"`
}

type InfoRequestStatus string

const (
	InfoReqPendingHead  InfoRequestStatus = "PENDING_HEAD"
	InfoReqApprovedSent InfoRequestStatus = "APPROVED_SENT"
	InfoReqRejected     InfoRequestStatus = "REJECTED"
	InfoReqResponded    InfoRequestStatus = "RESPONDED"
)

// OrderInfoRequest models a STAFF -> HEAD -> AGENCY request for additional order evidence.
type OrderInfoRequest struct {
	BaseUUID
	OrderID                  string            `gorm:"type:uuid;not null;index" json:"orderId"`
	Order                    *Order            `gorm:"foreignKey:OrderID" json:"order,omitempty"`
	RequestedByID            string            `gorm:"type:uuid;not null;index" json:"requestedById"`
	RequestedBy              *User             `gorm:"foreignKey:RequestedByID" json:"requestedBy,omitempty"`
	RequestNote              string            `gorm:"type:text;not null" json:"requestNote"`
	EvidenceRef              string            `gorm:"type:text" json:"evidenceRef"`
	Status                   InfoRequestStatus `gorm:"size:24;not null;index;default:'PENDING_HEAD'" json:"status"`
	ReviewedByID             *string           `gorm:"type:uuid;index" json:"reviewedById,omitempty"`
	ReviewedBy               *User             `gorm:"foreignKey:ReviewedByID" json:"reviewedBy,omitempty"`
	ReviewNote               string            `gorm:"type:text" json:"reviewNote"`
	ReviewedAt               *time.Time        `json:"reviewedAt,omitempty"`
	RespondedByID            *string           `gorm:"type:uuid;index" json:"respondedById,omitempty"`
	RespondedBy              *User             `gorm:"foreignKey:RespondedByID" json:"respondedBy,omitempty"`
	ResponseNote             string            `gorm:"type:text" json:"responseNote"`
	ResponseAttachmentTokens []string          `gorm:"type:jsonb;serializer:json" json:"responseAttachmentTokens"`
	RespondedAt              *time.Time        `json:"respondedAt,omitempty"`
}
