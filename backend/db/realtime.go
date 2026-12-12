package db

import (
	"encoding/json"
	"log"
	"time"

	"github.com/lib/pq"
	"github.com/ocmdpt/backend/ws"
)

// StartRealtimeListener connects to Postgres and listens for table change notifications.
func StartRealtimeListener(connStr string) {
	reportProblem := func(ev pq.ListenerEventType, err error) {
		if err != nil {
			log.Printf("Postgres listener problem: %v", err)
		}
	}

	listener := pq.NewListener(connStr, 10*time.Second, time.Minute, reportProblem)
	err := listener.Listen("table_change")
	if err != nil {
		log.Fatalf("Could not listen to channel: %v", err)
	}

	log.Println("⚡ Real-time Database Listener active on channel 'table_change'")

	for {
		select {
		case notification := <-listener.Notify:
			if notification == nil {
				continue
			}

			// Parse notification payload (expected JSON from Trigger)
			var data map[string]interface{}
			if err := json.Unmarshal([]byte(notification.Extra), &data); err != nil {
				log.Printf("Error unmarshaling notification: %v", err)
				continue
			}

			// Broadcast to WebSocket Hub
			table, _ := data["table"].(string)
			action, _ := data["action"].(string)

			log.Printf("DB Change: %s %s", action, table)

			// Push to global hub so all online users get updated instantly
			ws.EmitToAll("db:change", data)

		case <-time.After(90 * time.Second):
			go listener.Ping()
		}
	}
}
