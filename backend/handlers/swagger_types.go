package handlers

import "github.com/ocmdpt/backend/models"

// ErrorResponse โครงสร้างการตอบกลับเมื่อเกิดข้อผิดพลาดหรือไม่มีสิทธิ์เข้าถึง
type ErrorResponse struct {
	Success bool   `json:"success" example:"false"`                       // สถานะความสำเร็จ (false)
	Message string `json:"message" example:"ไม่มีสิทธิ์เข้าถึงข้อมูลนี้"` // ข้อความอธิบายข้อผิดพลาดภาษาไทย
}

// ProgressReportResponse โครงสร้างผลลัพธ์รายงานติดตามความคืบหน้ารายคำสั่ง
type ProgressReportResponse struct {
	Success bool               `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    []progressOrderRow `json:"data"`                   // รายการคำสั่งพร้อมสถานะและประวัติการดำเนินการ
	Total   int                `json:"total" example:"42"`     // จำนวนรายการทั้งหมดที่พบ
}

// SummaryReportResponse โครงสร้างผลลัพธ์รายงานสรุปภาพรวม (Dashboard / Summary)
type SummaryReportResponse struct {
	Success bool        `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    summaryData `json:"data"`                   // ข้อมูลสรุปยอดคำสั่งและจำนวนรายแยกตามมิติต่างๆ
}

// MonthlySurveyReportResponse โครงสร้างผลลัพธ์รายงานสำรวจรายเดือนและแยกตามหน่วยงานประจำปีงบประมาณ
type MonthlySurveyReportResponse struct {
	Success bool                  `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    monthlySurveyResponse `json:"data"`                   // ข้อมูลตารางสำรวจคำสั่งและคำขอฯ รายเดือนและรายหน่วยงาน
}

// PublicMonthlySurveyReportResponse โครงสร้างผลลัพธ์รายงานข้อมูลเปิดภาครัฐ (Zero PII)
type PublicMonthlySurveyReportResponse struct {
	Success bool                        `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    publicMonthlySurveyResponse `json:"data"`                   // ข้อมูลสถิติรวมแบบไม่ระบุตัวบุคคล
}

// PublicScorecardResponse โครงสร้างผลลัพธ์กระดานชี้วัดสาธารณะ (Public Scorecard)
type PublicScorecardResponse struct {
	Success bool            `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    publicScoreCard `json:"data"`                   // ข้อมูลภาพรวม ตัวชี้วัด และแนวโน้มรายเดือน
}

// PublicOrdersDrilldownData รายละเอียดรายการคำสั่งแบบเจาะลึกระดับสาธารณะ
type PublicOrdersDrilldownData struct {
	Period  string                 `json:"period" example:"6 เดือนล่าสุด"` // ช่วงเวลาที่สรุปผล
	Segment string                 `json:"segment" example:"in_progress"`   // กลุ่มสถานะที่กรอง (all, completed, in_progress, waiting_approval)
	Total   int                    `json:"total" example:"20"`              // จำนวนรายการที่ส่งกลับ
	Items   []publicOrderDrillItem `json:"items"`                           // รายการคำสั่ง (ไม่เปิดเผยข้อมูลส่วนบุคคล)
}

// PublicOrdersDrilldownResponse โครงสร้างผลลัพธ์รายการเจาะลึกสาธารณะ
type PublicOrdersDrilldownResponse struct {
	Success bool                      `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    PublicOrdersDrilldownData `json:"data"`                   // ข้อมูลรายการคำสั่งเจาะลึก
}

// StrategicBottleneckItem ระยะเวลาดำเนินการเฉลี่ยแยกตามกลุ่มงาน
type StrategicBottleneckItem struct {
	GroupName string  `json:"group_name" example:"กลุ่มงานที่ 1"` // ชื่อกลุ่มงาน
	AvgDays   float64 `json:"avg_days" example:"12.45"`           // จำนวนวันเฉลี่ยตั้งแต่รับเรื่องจนเสนอ อ.ก.ค.ศ.
}

// StrategicRevisionItem สถิติการส่งกลับขอข้อมูลเพิ่มเติมหรือทบทวนแยกตามหน่วยงาน
type StrategicRevisionItem struct {
	UnitName      string `json:"unit_name" example:"สพม.กรุงเทพมหานคร เขต 1"` // ชื่อหน่วยงาน
	RevisionCount int64  `json:"revision_count" example:"7"`                  // จำนวนครั้งที่มีการขอข้อมูลเพิ่มเติม/ส่งกลับ
}

// StrategicInsightsData ข้อมูลวิเคราะห์เชิงยุทธศาสตร์สำหรับผู้บริหาร
type StrategicInsightsData struct {
	Bottlenecks  []StrategicBottleneckItem `json:"bottlenecks"`  // ระยะเวลาดำเนินการเฉลี่ยรายกลุ่มงาน (ตรวจหาคอขวด)
	TopRevisions []StrategicRevisionItem   `json:"topRevisions"` // 10 อันดับหน่วยงานที่มีการขอข้อมูลเพิ่มเติมสูงสุด
}

// StrategicInsightsResponse โครงสร้างผลลัพธ์การวิเคราะห์เชิงยุทธศาสตร์
type StrategicInsightsResponse struct {
	Success bool                  `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    StrategicInsightsData `json:"data"`                   // ข้อมูลเชิงยุทธศาสตร์
}

// SLASummaryCounts ยอดสรุปสถานะ SLA ของคำสั่งที่ยังไม่แล้วเสร็จ
type SLASummaryCounts struct {
	Normal  int64 `json:"normal" example:"120"` // จำนวนคำสั่งที่อยู่ในเกณฑ์ปกติ
	NearDue int64 `json:"nearDue" example:"8"`  // จำนวนคำสั่งที่ใกล้ครบกำหนด (น้อยกว่า 72 ชั่วโมง)
	Overdue int64 `json:"overdue" example:"3"`  // จำนวนคำสั่งที่เกินกำหนด SLA
}

// SLAOverviewData ข้อมูลภาพรวม SLA และรายการเร่งด่วน
type SLAOverviewData struct {
	Summary SLASummaryCounts `json:"summary"` // ยอดสรุปจำนวนคำสั่งตามระดับ SLA
	Orders  []models.Order   `json:"orders"`  // รายการคำสั่งเรียงตามวันครบกำหนด (สูงสุด 50 รายการ)
}

// SLAOverviewResponse โครงสร้างผลลัพธ์ภาพรวม SLA
type SLAOverviewResponse struct {
	Success bool            `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    SLAOverviewData `json:"data"`                   // ข้อมูลสรุปและรายการคำสั่ง SLA
}

// OrdersListResponse โครงสร้างผลลัพธ์รายการคำสั่ง (รองรับการแบ่งหน้า)
type OrdersListResponse struct {
	Success    bool                 `json:"success" example:"true"` // สถานะความสำเร็จ
	Data       []models.Order       `json:"data"`                   // รายการคำสั่งตามสิทธิ์และตัวกรอง
	Pagination *OrderPaginationMeta `json:"pagination,omitempty"`   // ข้อมูลการแบ่งหน้า (แสดงเมื่อส่งพารามิเตอร์ page/pageSize/limit)
}

// FileVersionHistoryResponse โครงสร้างผลลัพธ์ประวัติเวอร์ชันไฟล์ของคำสั่ง
type FileVersionHistoryResponse struct {
	Success bool             `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    []models.FileLog `json:"data"`                   // รายการประวัติเวอร์ชันไฟล์เรียงจากเวอร์ชันล่าสุด
}

// DocumentCategoriesResponse โครงสร้างผลลัพธ์รายการรูปแบบเอกสารทั้งหมด
type DocumentCategoriesResponse struct {
	Success bool                          `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    []models.DocumentCategoryItem `json:"data"`                   // รายการรูปแบบเอกสาร / หนังสือราชการ
}

// DocumentCategoryItemResponse โครงสร้างผลลัพธ์ข้อมูลรูปแบบเอกสาร 1 รายการ
type DocumentCategoryItemResponse struct {
	Success bool                        `json:"success" example:"true"` // สถานะความสำเร็จ
	Data    models.DocumentCategoryItem `json:"data"`                   // ข้อมูลรูปแบบเอกสารที่สร้างหรือแก้ไข
}

// MessageResponse โครงสร้างผลลัพธ์ข้อความยืนยันการดำเนินการ
type MessageResponse struct {
	Success bool   `json:"success" example:"true"`                 // สถานะความสำเร็จ
	Message string `json:"message" example:"ลบข้อมูลเรียบร้อยแล้ว"` // ข้อความแจ้งผลการดำเนินการ
}
