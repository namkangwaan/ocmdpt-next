package utils

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"time"
)

type WebhookPayload struct {
	Event     string    `json:"event"`
	Timestamp time.Time `json:"timestamp"`
	Data      any       `json:"data"`
}

// SendWebhook dispatches a notification to an external URL.
// In production, you would fetch the webhook URL from the APIClient settings.
func SendWebhook(targetURL string, event string, data any) {
	if targetURL == "" {
		return
	}

	payload := WebhookPayload{
		Event:     event,
		Timestamp: time.Now(),
		Data:      data,
	}

	jsonData, _ := json.Marshal(payload)

	go func() {
		req, _ := http.NewRequest("POST", targetURL, bytes.NewBuffer(jsonData))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-OCMDPT-Event", event)

		client := &http.Client{Timeout: 10 * time.Second}
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("webhook failed: %v", err)
			return
		}
		defer resp.Body.Close()
		log.Printf("webhook sent to %s, status: %d", targetURL, resp.StatusCode)
	}()
}
