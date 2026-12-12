package utils

import (
	"bytes"
	"errors"
	"io"
)

// Malicious PDF Keywords to search for
var suspiciousKeywords = [][]byte{
	[]byte("/JS"),
	[]byte("/JavaScript"),
	[]byte("/OpenAction"),
	[]byte("/AA"), // Additional Actions (form field scripts)
	[]byte("/Launch"),
	[]byte("/EmbeddedFiles"),
}

// IsSafePDF reads the content of a PDF and checks for suspicious keywords/scripts.
// It returns an error if a potential script or action is detected.
func IsSafePDF(r io.Reader) error {
	// Read full content (limit is enforced by the caller)
	data, err := io.ReadAll(r)
	if err != nil {
		return err
	}

	// 1. Basic PDF Header Check
	if !bytes.HasPrefix(data, []byte("%PDF-")) {
		return errors.New("ไฟล์ไม่ใช่รูปแบบ PDF ที่ถูกต้อง")
	}

	// 2. Scan for Suspicious Keywords
	for _, kw := range suspiciousKeywords {
		if bytes.Contains(data, kw) {
			return errors.New("ตรวจพบสคริปต์หรือคำสั่งที่ไม่ได้รับอนุญาตภายในไฟล์ PDF กรุณาใช้ไฟล์ที่ไม่มีการฝังโค้ด (Malicious script detected)")
		}
	}

	return nil
}
