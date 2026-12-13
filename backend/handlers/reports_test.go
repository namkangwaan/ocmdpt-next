package handlers

import (
	"testing"
	"time"
)

func TestCurrentThaiFiscalYearBE(t *testing.T) {
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	cases := []struct {
		name string
		now  time.Time
		want int
	}{
		{"end of FY2569 (Sep 30 2026)", time.Date(2026, time.September, 30, 23, 59, 0, 0, bkk), 2569},
		{"start of FY2570 (Oct 1 2026)", time.Date(2026, time.October, 1, 0, 0, 0, 0, bkk), 2570},
		{"mid Q1 FY2570 (Dec 13 2026)", time.Date(2026, time.December, 13, 19, 0, 0, 0, bkk), 2570},
		{"Q2 FY2570 (Jan 15 2027)", time.Date(2027, time.January, 15, 10, 0, 0, 0, bkk), 2570},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := currentThaiFiscalYearBE(tc.now); got != tc.want {
				t.Fatalf("currentThaiFiscalYearBE(%v) = %d, want %d", tc.now, got, tc.want)
			}
		})
	}
}

func TestSummaryDateRange(t *testing.T) {
	bkk := time.FixedZone("Asia/Bangkok", 7*3600)
	dec13 := time.Date(2026, time.December, 13, 19, 0, 0, 0, bkk)

	t.Run("yearly default on Dec 13 2026 -> FY 2570", func(t *testing.T) {
		from, to, hasRange, label := summaryDateRange("yearly", "", "", "", dec13)
		if !hasRange {
			t.Fatal("expected hasRange=true for yearly")
		}
		wantFrom := time.Date(2026, time.October, 1, 0, 0, 0, 0, bkk)
		wantTo := time.Date(2027, time.October, 1, 0, 0, 0, 0, bkk)
		if !from.Equal(wantFrom) || !to.Equal(wantTo) {
			t.Fatalf("got range [%v, %v), want [%v, %v)", from, to, wantFrom, wantTo)
		}
		if label != "ปีงบประมาณ 2570" {
			t.Fatalf("got label %q, want %q", label, "ปีงบประมาณ 2570")
		}
	})

	t.Run("quarterly default on Dec 13 2026 -> Q1 FY 2570", func(t *testing.T) {
		from, to, hasRange, label := summaryDateRange("quarterly", "", "", "", dec13)
		if !hasRange {
			t.Fatal("expected hasRange=true for quarterly")
		}
		wantFrom := time.Date(2026, time.October, 1, 0, 0, 0, 0, bkk)
		wantTo := time.Date(2027, time.January, 1, 0, 0, 0, 0, bkk)
		if !from.Equal(wantFrom) || !to.Equal(wantTo) {
			t.Fatalf("got range [%v, %v), want [%v, %v)", from, to, wantFrom, wantTo)
		}
		if label != "ไตรมาส 1 ปีงบประมาณ 2570" {
			t.Fatalf("got label %q, want %q", label, "ไตรมาส 1 ปีงบประมาณ 2570")
		}
	})

	t.Run("monthly default on Dec 13 2026 -> Dec 2569", func(t *testing.T) {
		from, to, hasRange, label := summaryDateRange("monthly", "", "", "", dec13)
		if !hasRange {
			t.Fatal("expected hasRange=true for monthly")
		}
		wantFrom := time.Date(2026, time.December, 1, 0, 0, 0, 0, bkk)
		wantTo := time.Date(2027, time.January, 1, 0, 0, 0, 0, bkk)
		if !from.Equal(wantFrom) || !to.Equal(wantTo) {
			t.Fatalf("got range [%v, %v), want [%v, %v)", from, to, wantFrom, wantTo)
		}
		if label != "ธันวาคม 2569" {
			t.Fatalf("got label %q, want %q", label, "ธันวาคม 2569")
		}
	})

	t.Run("all -> hasRange false", func(t *testing.T) {
		_, _, hasRange, label := summaryDateRange("all", "", "", "", dec13)
		if hasRange {
			t.Fatal("expected hasRange=false for all")
		}
		if label != "ทั้งหมดทุกปีงบประมาณ" {
			t.Fatalf("got label %q, want %q", label, "ทั้งหมดทุกปีงบประมาณ")
		}
	})
}
