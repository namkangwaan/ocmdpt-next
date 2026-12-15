package utils

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"syscall"
	"time"
)

type WebhookPayload struct {
	Event     string    `json:"event"`
	Timestamp time.Time `json:"timestamp"`
	Data      any       `json:"data"`
}

// isBlockedWebhookIP returns true if the IP is loopback, private (RFC1918/ULA),
// link-local (including cloud metadata 169.254.169.254), unspecified, or multicast.
func isBlockedWebhookIP(ip net.IP) bool {
	if ip == nil {
		return true
	}
	return ip.IsLoopback() ||
		ip.IsPrivate() ||
		ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() ||
		ip.IsInterfaceLocalMulticast() ||
		ip.IsMulticast() ||
		ip.IsUnspecified()
}

// validateWebhookURL checks that targetURL uses an allowed scheme, has a valid host,
// and does not directly target localhost or a blocked private/metadata IP.
func validateWebhookURL(targetURL string) (*url.URL, error) {
	parsed, err := url.ParseRequestURI(strings.TrimSpace(targetURL))
	if err != nil {
		return nil, fmt.Errorf("invalid webhook URL: %w", err)
	}
	scheme := strings.ToLower(parsed.Scheme)
	if os.Getenv("NODE_ENV") == "production" {
		if scheme != "https" {
			return nil, errors.New("webhook URL must use https in production")
		}
	} else if scheme != "https" && scheme != "http" {
		return nil, errors.New("webhook URL must use http or https")
	}

	host := strings.TrimSpace(parsed.Hostname())
	if host == "" {
		return nil, errors.New("webhook URL missing host")
	}
	if strings.EqualFold(host, "localhost") || strings.HasSuffix(strings.ToLower(host), ".localhost") {
		return nil, errors.New("ssrf protection: localhost is blocked")
	}
	if ip := net.ParseIP(host); ip != nil && isBlockedWebhookIP(ip) {
		return nil, errors.New("ssrf protection: private or reserved IP is blocked")
	}
	return parsed, nil
}

// newSSRFProtectedClient returns an http.Client that blocks connections to private,
// loopback, and link-local/metadata IPs at dial time and refuses redirects.
func newSSRFProtectedClient() *http.Client {
	dialer := &net.Dialer{
		Timeout: 5 * time.Second,
		Control: func(network, address string, c syscall.RawConn) error {
			host, _, err := net.SplitHostPort(address)
			if err != nil {
				return err
			}
			ip := net.ParseIP(host)
			if isBlockedWebhookIP(ip) {
				return errors.New("ssrf protection: blocked target IP address")
			}
			return nil
		},
	}

	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			return dialer.DialContext(ctx, network, addr)
		},
		TLSHandshakeTimeout: 5 * time.Second,
	}

	return &http.Client{
		Timeout:   10 * time.Second,
		Transport: transport,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
}

// SendWebhook dispatches a notification to an external URL with SSRF protections.
func SendWebhook(targetURL string, event string, data any) {
	if strings.TrimSpace(targetURL) == "" {
		return
	}

	if _, err := validateWebhookURL(targetURL); err != nil {
		log.Printf("webhook blocked: %v", err)
		return
	}

	payload := WebhookPayload{
		Event:     event,
		Timestamp: time.Now(),
		Data:      data,
	}

	jsonData, err := json.Marshal(payload)
	if err != nil {
		log.Printf("webhook marshal failed: %v", err)
		return
	}

	go func() {
		req, err := http.NewRequest("POST", targetURL, bytes.NewBuffer(jsonData))
		if err != nil {
			log.Printf("webhook request build failed: %v", err)
			return
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-OCMDPT-Event", event)

		client := newSSRFProtectedClient()
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("webhook failed: %v", err)
			return
		}
		defer resp.Body.Close()
		log.Printf("webhook sent to %s, status: %d", targetURL, resp.StatusCode)
	}()
}
