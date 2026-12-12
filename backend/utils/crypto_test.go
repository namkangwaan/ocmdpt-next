package utils

import (
	"testing"

	"github.com/ocmdpt/backend/config"
)

const (
	testKeyNew = "n-0123456789abcdef0123456789abcdef"
	testKeyOld = "o-0123456789abcdef0123456789abcdef"
	testSalt   = "s-0123456789abcdef0123456789abcdef"
)

func setKeys(enc, salt, saltOld string) {
	config.C.EncryptionKey = enc
	config.C.SaltKey = salt
	config.C.SaltKeyOld = saltOld
}

func TestEncryptDecryptRoundTrip(t *testing.T) {
	setKeys(testKeyNew, testSalt, "")
	ct, err := Encrypt("1234567890123")
	if err != nil {
		t.Fatal(err)
	}
	got, err := Decrypt(ct)
	if err != nil || got != "1234567890123" {
		t.Fatalf("round trip failed: %q, %v", got, err)
	}
}

func TestDecryptLegacyKeyFallbacks(t *testing.T) {
	// Data written under the old scheme: AES key == SALT_KEY.
	setKeys(testSalt, testSalt, "")
	legacy, err := Encrypt("legacy-salt")
	if err != nil {
		t.Fatal(err)
	}
	// Data written under a rotated-out SALT_KEY.
	setKeys(testKeyOld, testSalt, "")
	rotated, err := Encrypt("rotated")
	if err != nil {
		t.Fatal(err)
	}

	setKeys(testKeyNew, testSalt, testKeyOld)
	if got, err := Decrypt(legacy); err != nil || got != "legacy-salt" {
		t.Errorf("SALT_KEY fallback failed: %q, %v", got, err)
	}
	if got, err := Decrypt(rotated); err != nil || got != "rotated" {
		t.Errorf("SALT_KEY_OLD fallback failed: %q, %v", got, err)
	}

	setKeys(testKeyNew, testSalt, "")
	if _, err := Decrypt(rotated); err == nil {
		t.Error("expected failure when no configured key matches")
	}
}

func TestEncryptRejectsShortKey(t *testing.T) {
	setKeys("short", testSalt, "")
	if _, err := Encrypt("x"); err == nil {
		t.Error("expected error for short encryption key")
	}
}
