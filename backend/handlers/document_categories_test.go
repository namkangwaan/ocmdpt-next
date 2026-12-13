package handlers

import (
	"testing"

	"github.com/ocmdpt/backend/models"
)

func TestNormalizeDocumentCategoryBuiltins(t *testing.T) {
	cases := []struct {
		input string
		want  models.DocumentCategory
		ok    bool
	}{
		{"ORDER", models.DocCategoryOrder, true},
		{" order ", models.DocCategoryOrder, true},
		{"request", models.DocCategoryRequest, true},
		{"MEETING_MINUTES", models.DocCategoryMeetingMinutes, true},
		{" other ", models.DocCategoryOther, true},
		{"", "", false},
		{"BOGUS", "", false},
	}

	for _, tc := range cases {
		got, ok := normalizeDocumentCategory(tc.input)
		if ok != tc.ok || got != tc.want {
			t.Errorf("normalizeDocumentCategory(%q) = (%q, %v), want (%q, %v)", tc.input, got, ok, tc.want, tc.ok)
		}
	}
}

func TestCategoryLabelAndDocumentTerm(t *testing.T) {
	if got := categoryLabel(models.DocCategoryOrder); got != "คำสั่ง" {
		t.Errorf("categoryLabel(ORDER) = %q", got)
	}
	if got := categoryLabel(models.DocCategoryRequest); got != "คำขอ" {
		t.Errorf("categoryLabel(REQUEST) = %q", got)
	}
	if got := categoryLabel(models.DocCategoryMeetingMinutes); got != "รายงานการประชุม" {
		t.Errorf("categoryLabel(MEETING_MINUTES) = %q", got)
	}
	if got := categoryLabel(models.DocCategoryOther); got != "อื่น ๆ" {
		t.Errorf("categoryLabel(OTHER) = %q", got)
	}
	if got := categoryLabel("CAT_CUSTOM"); got != "CAT_CUSTOM" {
		t.Errorf("categoryLabel(CAT_CUSTOM) = %q, want CAT_CUSTOM", got)
	}

	if got := documentTerm(models.DocCategoryOrder); got != "คำสั่ง" {
		t.Errorf("documentTerm(ORDER) = %q", got)
	}
	if got := documentTerm(models.DocCategoryRequest); got != "คำขอ" {
		t.Errorf("documentTerm(REQUEST) = %q", got)
	}
	if got := documentTerm(models.DocCategoryMeetingMinutes); got != "รายงานการประชุม" {
		t.Errorf("documentTerm(MEETING_MINUTES) = %q", got)
	}
	if got := documentTerm(models.DocCategoryOther); got != "เอกสาร" {
		t.Errorf("documentTerm(OTHER) = %q", got)
	}
}

func TestBuiltinDocumentCategoryCodes(t *testing.T) {
	expected := []string{"ORDER", "REQUEST", "MEETING_MINUTES", "OTHER"}
	if len(builtinDocumentCategoryCodes) != len(expected) {
		t.Fatalf("expected %d builtin codes, got %d", len(expected), len(builtinDocumentCategoryCodes))
	}
	for _, code := range expected {
		if !builtinDocumentCategoryCodes[code] {
			t.Errorf("missing builtin code %s", code)
		}
	}
}
