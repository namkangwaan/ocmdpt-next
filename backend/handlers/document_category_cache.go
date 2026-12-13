package handlers

import (
	"sync"
	"time"

	"github.com/ocmdpt/backend/db"
	"github.com/ocmdpt/backend/models"
)

const documentCategoryCacheTTL = 30 * time.Second

var (
	docCatCacheMu      sync.RWMutex
	docCatCacheNames   map[string]string
	docCatCacheExpires time.Time
)

// documentCategoryNames returns a cached map of CODE -> Name for non-deleted categories.
func documentCategoryNames() map[string]string {
	now := time.Now()

	docCatCacheMu.RLock()
	if docCatCacheNames != nil && now.Before(docCatCacheExpires) {
		cached := docCatCacheNames
		docCatCacheMu.RUnlock()
		return cached
	}
	docCatCacheMu.RUnlock()

	if db.DB == nil {
		return map[string]string{}
	}

	var items []models.DocumentCategoryItem
	if err := db.DB.Select("code, name").Find(&items).Error; err != nil {
		return map[string]string{}
	}

	fresh := make(map[string]string, len(items))
	for _, item := range items {
		if item.Code != "" {
			fresh[item.Code] = item.Name
		}
	}

	docCatCacheMu.Lock()
	docCatCacheNames = fresh
	docCatCacheExpires = time.Now().Add(documentCategoryCacheTTL)
	docCatCacheMu.Unlock()

	return fresh
}

// invalidateDocumentCategoryCache clears the cached category map after admin mutations.
func invalidateDocumentCategoryCache() {
	docCatCacheMu.Lock()
	docCatCacheNames = nil
	docCatCacheExpires = time.Time{}
	docCatCacheMu.Unlock()
}
