package handlers

import "testing"

func TestFileTokenPattern(t *testing.T) {
	valid := []string{
		"0123456789abcdef0123456789abcdef0123456789abcdef", // 48 hex (current)
		"0123456789abcdef0123456789abcdef",                 // 32 hex (legacy)
	}
	for _, tok := range valid {
		if !fileTokenPattern.MatchString(tok) {
			t.Errorf("expected %q to be accepted", tok)
		}
	}

	invalid := []string{
		"", "*", "?", "[a-f]*", "*.*", "..", "../x", ".upload-123456",
		"0123456789ABCDEF0123456789ABCDEF",   // uppercase
		"0123456789abcdef0123456789abcde",    // 31 chars
		"0123456789abcdef0123456789abcdef*",  // trailing glob
		"0123456789abcdef0123456789abcdef\n", // trailing newline
	}
	for _, tok := range invalid {
		if fileTokenPattern.MatchString(tok) {
			t.Errorf("expected %q to be rejected", tok)
		}
	}
}
