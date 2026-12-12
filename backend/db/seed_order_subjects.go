package db

import (
	"github.com/ocmdpt/backend/models"
	"gorm.io/gorm"
)

type subjectSeedEntry struct {
	Name            string
	OrderTypeName   string
	DefaultPosition string
	DefaultStanding string
}

// seedOrderSubjects seeds default รายการเรื่อง for CLERK order entry and backfills metadata.
func seedOrderSubjects(tx *gorm.DB) error {
	entries := []subjectSeedEntry{
		{Name: "ให้ข้าราชการครูฯ มีวิทยฐานะครูชำนาญการ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ครู", DefaultStanding: "ชำนาญการ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะครูชำนาญการพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ครู", DefaultStanding: "ชำนาญการพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะครูเชี่ยวชาญ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ครู", DefaultStanding: "เชี่ยวชาญ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะครูเชี่ยวชาญพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ครู", DefaultStanding: "เชี่ยวชาญพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ มีวิทยฐานะรองผู้อำนวยการสถานศึกษาชำนาญการ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "รองผู้อำนวยการสถานศึกษา", DefaultStanding: "ชำนาญการ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะรองผู้อำนวยการสถานศึกษาชำนาญการพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "รองผู้อำนวยการสถานศึกษา", DefaultStanding: "ชำนาญการพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะรองผู้อำนวยการสถานศึกษาเชี่ยวชาญ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "รองผู้อำนวยการสถานศึกษา", DefaultStanding: "เชี่ยวชาญ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะรองผู้อำนวยการสถานศึกษาเชี่ยวชาญพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "รองผู้อำนวยการสถานศึกษา", DefaultStanding: "เชี่ยวชาญพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ มีวิทยฐานะผู้อำนวยการสถานศึกษาชำนาญการ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ผู้อำนวยการสถานศึกษา", DefaultStanding: "ชำนาญการ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะผู้อำนวยการสถานศึกษาชำนาญการพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ผู้อำนวยการสถานศึกษา", DefaultStanding: "ชำนาญการพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะผู้อำนวยการสถานศึกษาเชี่ยวชาญ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ผู้อำนวยการสถานศึกษา", DefaultStanding: "เชี่ยวชาญ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะผู้อำนวยการสถานศึกษาเชี่ยวชาญพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ผู้อำนวยการสถานศึกษา", DefaultStanding: "เชี่ยวชาญพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะศึกษานิเทศก์ชำนาญการ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ศึกษานิเทศก์", DefaultStanding: "ชำนาญการ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะศึกษานิเทศก์ชำนาญการพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ศึกษานิเทศก์", DefaultStanding: "ชำนาญการพิเศษ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะศึกษานิเทศก์เชี่ยวชาญ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ศึกษานิเทศก์", DefaultStanding: "เชี่ยวชาญ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะศึกษานิเทศก์เชี่ยวชาญพิเศษ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ศึกษานิเทศก์", DefaultStanding: "เชี่ยวชาญพิเศษ"},
		{Name: "ย้ายและแต่งตั้งข้าราชการครูฯ", OrderTypeName: "ย้ายและแต่งตั้ง"},
		{Name: "ตัดโอนตำแหน่งและอัตราเงินเดือนฯ", OrderTypeName: "ตัดโอนตำแหน่งและอัตราเงินเดือน"},
		{Name: "กำหนดตำแหน่งและอัตราเงินเดือนฯ", OrderTypeName: "ปรับปรุงการกำหนดตำแหน่ง"},
		{Name: "บรรจุและแต่งตั้งครูผู้ช่วย", OrderTypeName: "บรรจุแต่งตั้ง"},
		{Name: "แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู", OrderTypeName: "แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู"},
		{Name: "เปลี่ยนตำแหน่ง", OrderTypeName: "เปลี่ยนตำแหน่ง"},
		{Name: "โอนข้าราชการครูฯ", OrderTypeName: "การโอน"},
		{Name: "ขอเพิ่มวุฒิการศึกษาในทะเบียนประวัติ", OrderTypeName: "ปรับอัตราเงินเดือน"},
		{Name: "แก้ไขข้อมูลในทะเบียนประวัติ", OrderTypeName: "เปลี่ยนตำแหน่ง"},
		{Name: "ข้าราชการครูฯ ขอลาออกจากราชการ", OrderTypeName: "ออกจากราชการ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะ รอง ผอ. สพท.เชี่ยวชาญ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "รองผู้อำนวยการเขตพื้นที่การศึกษา", DefaultStanding: "เชี่ยวชาญ"},
		{Name: "ให้ข้าราชการครูฯ เลื่อนเป็นวิทยฐานะ ผอ. สพท.เชี่ยวชาญ", OrderTypeName: "วิทยฐานะ", DefaultPosition: "ผู้อำนวยการเขตพื้นที่การศึกษา", DefaultStanding: "เชี่ยวชาญ"},
		{Name: "เพิกถอนคำสั่งฯ", OrderTypeName: "อื่นๆ"},
		{Name: "เอกสารเพิ่มเติม", OrderTypeName: "เลื่อนเงินเดือน"},
		{Name: "บรรจุกลับ", OrderTypeName: "บรรจุกลับเข้ารับราชการ"},
		{Name: "อื่น ๆ", OrderTypeName: "อื่น ๆ"},
		{Name: "แก้ไขคำสั่ง", OrderTypeName: "อื่น ๆ"},
		{Name: "ข้าราชการครูฯ ถึงแก่กรรม", OrderTypeName: "อื่น ๆ"},
		{Name: "เปลี่ยนชื่อกรรมการ", OrderTypeName: "อื่น ๆ"},
		{Name: "เพิ่ม / เปลี่ยนแปลง / แก้ไข ผู้ใช้งานในระบบทะเบียนประวัติฯ", OrderTypeName: "อื่น ๆ"},
		{Name: "ขอใช้ / เพิ่มข้อมูล ใน ระบบ e-Meetings", OrderTypeName: "อื่น ๆ"},
		{Name: "รายงานการประชุม อ.ก.ค.ศ. เขตพื้นที่การศึกษา / ศธจ. / ส่วนราชการ / หน่วยงานการศึกษา", OrderTypeName: "อื่น ๆ"},
		{Name: "คำขอโอน", OrderTypeName: "คำขอ"},
		{Name: "คำขอบรรจุกลับเข้ารับราชการ", OrderTypeName: "คำขอ"},
		{Name: "คำขอแก้ไขวัน เดือน ปี เกิด", OrderTypeName: "คำขอ"},
		{Name: "คำขอหารือ", OrderTypeName: "คำขอ"},
		{Name: "การจัดทำคำให้การคดีปกครอง", OrderTypeName: "คำขอ"},
		{Name: "ย้ายข้าราชการครูฯ", OrderTypeName: "ย้ายและแต่งตั้ง"},
		{Name: "ปรับปรุงการกำหนดตำแหน่งข้าราชการครูฯ", OrderTypeName: "ปรับปรุงการกำหนดตำแหน่ง"},
		{Name: "ยกเลิกคำสั่ง", OrderTypeName: "อื่น ๆ"},
	}

	var existingCount int64
	if err := tx.Unscoped().Model(&models.OrderSubjectItem{}).Count(&existingCount).Error; err != nil {
		return err
	}

	if existingCount == 0 {
		for idx, e := range entries {
			item := models.OrderSubjectItem{
				Name:            e.Name,
				OrderTypeName:   e.OrderTypeName,
				DefaultPosition: e.DefaultPosition,
				DefaultStanding: e.DefaultStanding,
				SortOrder:       idx + 1,
				IsActive:        true,
			}
			if err := tx.Create(&item).Error; err != nil {
				return err
			}
		}
		return nil
	}

	// Backfill order_type_name / default_position / default_standing for existing seeded rows
	for _, e := range entries {
		var existing models.OrderSubjectItem
		if err := tx.Where("name = ? AND deleted_at IS NULL", e.Name).First(&existing).Error; err == nil {
			if existing.OrderTypeName == "" {
				if err := tx.Model(&existing).Updates(map[string]any{
					"order_type_name":  e.OrderTypeName,
					"default_position": e.DefaultPosition,
					"default_standing": e.DefaultStanding,
				}).Error; err != nil {
					return err
				}
			}
		}
	}
	return nil
}
