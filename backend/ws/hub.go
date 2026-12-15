package ws

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"sync"

	"github.com/gorilla/websocket"
	"github.com/ocmdpt/backend/config"
)

// Event types mirror frontend SOCKET_EVENTS constants
const (
	EventOrderCreated    = "order:created"
	EventStatusChanged   = "order:statusChanged"
	EventTaskAssigned    = "task:assigned"
	EventUserUpdated        = "user:updated"
	EventPermissionsUpdated = "permissions:updated"
	EventNotificationNew    = "notification:new"
)

type Message struct {
	Event   string `json:"event"`
	Payload any    `json:"payload"`
}

type Client struct {
	hub     *Hub
	conn    *websocket.Conn
	send    chan []byte
	GroupID string
	UserID  string
	Role    string
}

type Hub struct {
	clients    map[*Client]bool
	broadcast  chan *roomMessage
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
}

type roomMessage struct {
	groupID string // empty = broadcast to all
	msg     []byte
}

var H = &Hub{
	clients:    make(map[*Client]bool),
	broadcast:  make(chan *roomMessage, 256),
	register:   make(chan *Client),
	unregister: make(chan *Client),
}

var upgrader = websocket.Upgrader{
	CheckOrigin:     checkWSOrigin,
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
}

// checkWSOrigin only allows browsers loaded from the configured frontend (exact match).
// Requests without an Origin header (non-browser clients) are allowed; they cannot be
// driven by a victim's cookies.
func checkWSOrigin(r *http.Request) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	if origin == strings.TrimRight(config.C.AppURL, "/") {
		return true
	}
	if config.C.Env != "production" && origin == "http://localhost:3000" {
		return true
	}
	log.Printf("ws: rejected origin %q", origin)
	return false
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
			}
			h.mu.Unlock()

		case msg := <-h.broadcast:
			h.mu.RLock()
			for client := range h.clients {
				if msg.groupID == "" || client.GroupID == msg.groupID {
					select {
					case client.send <- msg.msg:
					default:
						// slow client — drop message
					}
				}
			}
			h.mu.RUnlock()
		}
	}
}

// EmitToGroup sends an event to all clients in a group (empty = all clients).
func EmitToGroup(groupID, event string, payload any) {
	data, err := json.Marshal(Message{Event: event, Payload: payload})
	if err != nil {
		log.Printf("ws marshal error: %v", err)
		return
	}
	H.broadcast <- &roomMessage{groupID: groupID, msg: data}
}

// EmitToUser sends an event to a specific user (all their connections).
func EmitToUser(userID, event string, payload any) {
	data, err := json.Marshal(Message{Event: event, Payload: payload})
	if err != nil {
		log.Printf("ws marshal error: %v", err)
		return
	}
	H.mu.RLock()
	for client := range H.clients {
		if client.UserID == userID {
			select {
			case client.send <- data:
			default:
			}
		}
	}
	H.mu.RUnlock()
}

// EmitToAll broadcasts an event to every connected client.
func EmitToAll(event string, payload any) {
	EmitToGroup("", event, payload)
}

// ServeWS upgrades an HTTP connection to WebSocket.
func ServeWS(w http.ResponseWriter, r *http.Request, userID, groupID, role string) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("ws upgrade error: %v", err)
		return
	}

	client := &Client{
		hub:     H,
		conn:    conn,
		send:    make(chan []byte, 64),
		GroupID: groupID,
		UserID:  userID,
		Role:    role,
	}
	H.register <- client

	go client.writePump()
	go client.readPump()
}

func (c *Client) writePump() {
	defer func() {
		c.conn.Close()
		c.hub.unregister <- c
	}()
	for msg := range c.send {
		if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
			return
		}
	}
}

func (c *Client) readPump() {
	defer func() { c.conn.Close() }()
	for {
		_, _, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		// Client messages are not processed (server-push only)
	}
}
