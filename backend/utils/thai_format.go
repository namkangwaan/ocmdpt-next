package utils

import (
	"fmt"
	"strings"
	"time"
)

var thaiDigits = strings.NewReplacer(
	"0", "๐",
	"1", "๑",
	"2", "๒",
	"3", "๓",
	"4", "๔",
	"5", "๕",
	"6", "๖",
	"7", "๗",
	"8", "๘",
	"9", "๙",
)

var thaiMonthsLong = [...]string{
	"มกราคม",
	"กุมภาพันธ์",
	"มีนาคม",
	"เมษายน",
	"พฤษภาคม",
	"มิถุนายน",
	"กรกฎาคม",
	"สิงหาคม",
	"กันยายน",
	"ตุลาคม",
	"พฤศจิกายน",
	"ธันวาคม",
}

func ToArabicOrThai(value any, useThaiDigits bool) string {
	text := fmt.Sprint(value)
	if !useThaiDigits {
		return text
	}
	return thaiDigits.Replace(text)
}

func FormatThaiDateLong(t time.Time) string {
	month := thaiMonthsLong[int(t.Month())-1]
	return fmt.Sprintf("%s %s %s", ToArabicOrThai(t.Day(), true), month, ToArabicOrThai(t.Year()+543, true))
}
