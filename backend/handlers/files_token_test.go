package handlers

import (
	"os"
	"path/filepath"
	"testing"
)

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

func TestResolveUploadStoragePath(t *testing.T) {
	root := t.TempDir()
	uploadsDir := filepath.Join(root, "uploads")
	if err := os.MkdirAll(uploadsDir, 0o755); err != nil {
		t.Fatalf("mkdir uploads: %v", err)
	}
	seedPDF := filepath.Join(uploadsDir, "seed-test.pdf")
	if err := os.WriteFile(seedPDF, []byte("%PDF-1.7\n"), 0o644); err != nil {
		t.Fatalf("write seed-test.pdf: %v", err)
	}
	tempFile := filepath.Join(uploadsDir, uploadTempPrefix+"12345")
	if err := os.WriteFile(tempFile, []byte("tmp"), 0o644); err != nil {
		t.Fatalf("write temp file: %v", err)
	}
	outsidePDF := filepath.Join(root, "outside.pdf")
	if err := os.WriteFile(outsidePDF, []byte("%PDF-1.7\n"), 0o644); err != nil {
		t.Fatalf("write outside.pdf: %v", err)
	}

	got, ok := resolveUploadStoragePath(uploadsDir, "uploads/seed-test.pdf")
	if !ok {
		t.Fatalf("expected uploads/seed-test.pdf to resolve")
	}
	wantReal, _ := filepath.EvalSymlinks(seedPDF)
	if got != wantReal {
		t.Fatalf("got %q, want %q", got, wantReal)
	}

	rejected := []string{
		"",
		"   ",
		"uploads",
		"uploads/missing.pdf",
		"uploads/" + uploadTempPrefix + "12345",
		"../outside.pdf",
		"uploads/../outside.pdf",
		outsidePDF,
	}
	for _, tc := range rejected {
		if p, ok := resolveUploadStoragePath(uploadsDir, tc); ok {
			t.Errorf("expected %q to be rejected, got %q", tc, p)
		}
	}
}
