package utils

import (
	"net"
	"testing"
)

func TestIsBlockedWebhookIP(t *testing.T) {
	blocked := []string{
		"127.0.0.1",
		"10.0.0.1",
		"172.16.0.1",
		"192.168.1.10",
		"169.254.169.254",
		"0.0.0.0",
		"::1",
		"fe80::1",
		"fc00::1",
	}
	for _, raw := range blocked {
		ip := net.ParseIP(raw)
		if !isBlockedWebhookIP(ip) {
			t.Errorf("expected %s to be blocked", raw)
		}
	}

	allowed := []string{
		"93.184.216.34",
		"8.8.8.8",
		"2001:4860:4860::8888",
	}
	for _, raw := range allowed {
		ip := net.ParseIP(raw)
		if isBlockedWebhookIP(ip) {
			t.Errorf("expected %s to be allowed", raw)
		}
	}
}

func TestValidateWebhookURL(t *testing.T) {
	badURLs := []string{
		"ftp://example.com/hook",
		"file:///etc/passwd",
		"http://localhost:8080/hook",
		"http://127.0.0.1:8090/internal",
		"http://169.254.169.254/latest/meta-data/",
		"http://10.0.0.5/hook",
		"https://[::1]/hook",
	}
	for _, u := range badURLs {
		if _, err := validateWebhookURL(u); err == nil {
			t.Errorf("expected %q to be rejected", u)
		}
	}

	if _, err := validateWebhookURL("https://hooks.example.go.th/ocmdpt"); err != nil {
		t.Errorf("expected valid https URL to pass, got %v", err)
	}
}
