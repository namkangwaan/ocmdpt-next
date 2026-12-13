package handlers

import (
	"testing"

	"github.com/ocmdpt/backend/models"
)

func TestDocumentTerm(t *testing.T) {
	cases := []struct {
		category models.DocumentCategory
		want     string
	}{
		{models.DocCategoryOrder, "คำสั่ง"},
		{models.DocCategoryRequest, "คำขอ"},
		{models.DocCategoryMeetingMinutes, "รายงานการประชุม"},
		{models.DocCategoryOther, "เอกสาร"},
	}

	for _, tc := range cases {
		if got := documentTerm(tc.category); got != tc.want {
			t.Errorf("documentTerm(%q) = %q, want %q", tc.category, got, tc.want)
		}
	}
}
