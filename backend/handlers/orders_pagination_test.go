package handlers

import (
	"encoding/json"
	"testing"
)

func TestParseOrderPaginationParams(t *testing.T) {
	tests := []struct {
		name     string
		page     string
		pageSize string
		limit    string
		all      string
		want     OrderPaginationParams
	}{
		{
			name: "no params preserves legacy unpaginated behavior",
			want: OrderPaginationParams{Enabled: false, All: false},
		},
		{
			name:     "whitespace-only params preserves legacy unpaginated behavior",
			page:     "   ",
			pageSize: "\t",
			limit:    " ",
			all:      " ",
			want:     OrderPaginationParams{Enabled: false, All: false},
		},
		{
			name:     "all=true disables pagination even when page params are present",
			page:     "2",
			pageSize: "24",
			all:      "true",
			want:     OrderPaginationParams{Enabled: false, All: true},
		},
		{
			name: "all=TRUE case-insensitive with whitespace",
			all:  " TRUE ",
			want: OrderPaginationParams{Enabled: false, All: true},
		},
		{
			name: "all=false without page params remains unpaginated",
			all:  "false",
			want: OrderPaginationParams{Enabled: false, All: false},
		},
		{
			name: "page only uses default pageSize=24",
			page: "1",
			want: OrderPaginationParams{Enabled: true, Page: 1, PageSize: 24, Offset: 0},
		},
		{
			name: "page=3 computes offset=48 with default pageSize=24",
			page: "3",
			want: OrderPaginationParams{Enabled: true, Page: 3, PageSize: 24, Offset: 48},
		},
		{
			name:     "page and pageSize",
			page:     "2",
			pageSize: "12",
			want:     OrderPaginationParams{Enabled: true, Page: 2, PageSize: 12, Offset: 12},
		},
		{
			name:  "limit acts as alias when pageSize is empty",
			limit: "50",
			want:  OrderPaginationParams{Enabled: true, Page: 1, PageSize: 50, Offset: 0},
		},
		{
			name:     "pageSize takes precedence over limit",
			page:     "2",
			pageSize: "48",
			limit:    "10",
			want:     OrderPaginationParams{Enabled: true, Page: 2, PageSize: 48, Offset: 48},
		},
		{
			name:     "pageSize clamped to minimum 1",
			page:     "2",
			pageSize: "0",
			want:     OrderPaginationParams{Enabled: true, Page: 2, PageSize: 1, Offset: 1},
		},
		{
			name:     "negative pageSize clamped to minimum 1",
			pageSize: "-10",
			want:     OrderPaginationParams{Enabled: true, Page: 1, PageSize: 1, Offset: 0},
		},
		{
			name:     "pageSize clamped to maximum 100",
			page:     "2",
			pageSize: "500",
			want:     OrderPaginationParams{Enabled: true, Page: 2, PageSize: 100, Offset: 100},
		},
		{
			name:  "limit clamped to maximum 100",
			limit: "250",
			want:  OrderPaginationParams{Enabled: true, Page: 1, PageSize: 100, Offset: 0},
		},
		{
			name:     "invalid page and pageSize fall back to defaults",
			page:     "abc",
			pageSize: "xyz",
			want:     OrderPaginationParams{Enabled: true, Page: 1, PageSize: 24, Offset: 0},
		},
		{
			name: "non-positive page falls back to 1",
			page: "0",
			want: OrderPaginationParams{Enabled: true, Page: 1, PageSize: 24, Offset: 0},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := parseOrderPaginationParams(tc.page, tc.pageSize, tc.limit, tc.all)
			if got != tc.want {
				t.Fatalf("parseOrderPaginationParams(%q, %q, %q, %q) = %+v, want %+v",
					tc.page, tc.pageSize, tc.limit, tc.all, got, tc.want)
			}
		})
	}
}

func TestBuildOrderPaginationMeta(t *testing.T) {
	tests := []struct {
		name     string
		page     int
		pageSize int
		total    int64
		want     OrderPaginationMeta
	}{
		{
			name:     "empty total returns zero totalPages and no prev/next",
			page:     1,
			pageSize: 24,
			total:    0,
			want: OrderPaginationMeta{
				Page:       1,
				PageSize:   24,
				Total:      0,
				TotalPages: 0,
				HasNext:    false,
				HasPrev:    false,
			},
		},
		{
			name:     "empty total on page 2 still has no prev/next",
			page:     2,
			pageSize: 24,
			total:    0,
			want: OrderPaginationMeta{
				Page:       2,
				PageSize:   24,
				Total:      0,
				TotalPages: 0,
				HasNext:    false,
				HasPrev:    false,
			},
		},
		{
			name:     "single exact page",
			page:     1,
			pageSize: 24,
			total:    24,
			want: OrderPaginationMeta{
				Page:       1,
				PageSize:   24,
				Total:      24,
				TotalPages: 1,
				HasNext:    false,
				HasPrev:    false,
			},
		},
		{
			name:     "first page of multiple",
			page:     1,
			pageSize: 24,
			total:    25,
			want: OrderPaginationMeta{
				Page:       1,
				PageSize:   24,
				Total:      25,
				TotalPages: 2,
				HasNext:    true,
				HasPrev:    false,
			},
		},
		{
			name:     "middle page",
			page:     2,
			pageSize: 24,
			total:    70,
			want: OrderPaginationMeta{
				Page:       2,
				PageSize:   24,
				Total:      70,
				TotalPages: 3,
				HasNext:    true,
				HasPrev:    true,
			},
		},
		{
			name:     "last page",
			page:     3,
			pageSize: 24,
			total:    70,
			want: OrderPaginationMeta{
				Page:       3,
				PageSize:   24,
				Total:      70,
				TotalPages: 3,
				HasNext:    false,
				HasPrev:    true,
			},
		},
		{
			name:     "guards invalid pageSize<=0 and negative total",
			page:     0,
			pageSize: 0,
			total:    -5,
			want: OrderPaginationMeta{
				Page:       1,
				PageSize:   24,
				Total:      0,
				TotalPages: 0,
				HasNext:    false,
				HasPrev:    false,
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := buildOrderPaginationMeta(tc.page, tc.pageSize, tc.total)
			if got != tc.want {
				t.Fatalf("buildOrderPaginationMeta(%d, %d, %d) = %+v, want %+v",
					tc.page, tc.pageSize, tc.total, got, tc.want)
			}
		})
	}
}

func TestOrderPaginationMetaJSONTags(t *testing.T) {
	meta := buildOrderPaginationMeta(2, 24, 50)
	raw, err := json.Marshal(meta)
	if err != nil {
		t.Fatalf("json.Marshal failed: %v", err)
	}

	var decoded map[string]any
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("json.Unmarshal failed: %v", err)
	}

	expectedKeys := []string{"page", "pageSize", "total", "totalPages", "hasNext", "hasPrev"}
	if len(decoded) != len(expectedKeys) {
		t.Fatalf("unexpected JSON key count: got %d (%v), want %d", len(decoded), decoded, len(expectedKeys))
	}
	for _, k := range expectedKeys {
		if _, ok := decoded[k]; !ok {
			t.Fatalf("missing expected JSON key %q in %s", k, string(raw))
		}
	}
}
