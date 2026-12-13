package handlers

import (
	"strconv"
	"strings"
)

const (
	defaultOrderPage     = 1
	defaultOrderPageSize = 24
	minOrderPageSize     = 1
	maxOrderPageSize     = 100
)

// OrderPaginationMeta describes server-side pagination state for ListOrders responses.
type OrderPaginationMeta struct {
	Page       int   `json:"page"`
	PageSize   int   `json:"pageSize"`
	Total      int64 `json:"total"`
	TotalPages int   `json:"totalPages"`
	HasNext    bool  `json:"hasNext"`
	HasPrev    bool  `json:"hasPrev"`
}

// OrderPaginationParams holds parsed pagination query parameters for ListOrders.
type OrderPaginationParams struct {
	Enabled  bool
	All      bool
	Page     int
	PageSize int
	Offset   int
}

func clampOrderPageSize(size int) int {
	if size < minOrderPageSize {
		return minOrderPageSize
	}
	if size > maxOrderPageSize {
		return maxOrderPageSize
	}
	return size
}

// parseOrderPaginationParams parses page/pageSize/limit/all query values.
// When all=true, pagination is disabled with All=true.
// When none of page, pageSize, or limit are provided, Enabled=false for backward compatibility.
func parseOrderPaginationParams(pageRaw, pageSizeRaw, limitRaw, allRaw string) OrderPaginationParams {
	if strings.EqualFold(strings.TrimSpace(allRaw), "true") {
		return OrderPaginationParams{
			Enabled: false,
			All:     true,
		}
	}

	pageStr := strings.TrimSpace(pageRaw)
	pageSizeStr := strings.TrimSpace(pageSizeRaw)
	limitStr := strings.TrimSpace(limitRaw)

	if pageStr == "" && pageSizeStr == "" && limitStr == "" {
		return OrderPaginationParams{
			Enabled: false,
		}
	}

	page := defaultOrderPage
	if pageStr != "" {
		if parsed, err := strconv.Atoi(pageStr); err == nil && parsed > 0 {
			page = parsed
		}
	}

	pageSize := defaultOrderPageSize
	sizeSource := pageSizeStr
	if sizeSource == "" {
		sizeSource = limitStr
	}
	if sizeSource != "" {
		if parsed, err := strconv.Atoi(sizeSource); err == nil {
			pageSize = clampOrderPageSize(parsed)
		}
	}

	return OrderPaginationParams{
		Enabled:  true,
		All:      false,
		Page:     page,
		PageSize: pageSize,
		Offset:   (page - 1) * pageSize,
	}
}

// buildOrderPaginationMeta computes pagination metadata from page, pageSize, and total row count.
func buildOrderPaginationMeta(page, pageSize int, total int64) OrderPaginationMeta {
	if page < defaultOrderPage {
		page = defaultOrderPage
	}
	if pageSize <= 0 {
		pageSize = defaultOrderPageSize
	}
	if total < 0 {
		total = 0
	}

	totalPages := 0
	if total > 0 {
		totalPages = int((total + int64(pageSize) - 1) / int64(pageSize))
	}

	return OrderPaginationMeta{
		Page:       page,
		PageSize:   pageSize,
		Total:      total,
		TotalPages: totalPages,
		HasNext:    totalPages > 0 && page < totalPages,
		HasPrev:    totalPages > 0 && page > 1,
	}
}
