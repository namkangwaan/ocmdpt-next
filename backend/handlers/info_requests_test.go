package handlers

import "testing"

func TestMarshalTokenListJSON(t *testing.T) {
	nilJSON, err := marshalTokenListJSON(nil)
	if err != nil {
		t.Fatalf("unexpected error on nil slice: %v", err)
	}
	if nilJSON != "[]" {
		t.Fatalf("expected %q, got %q", "[]", nilJSON)
	}

	emptyJSON, err := marshalTokenListJSON([]string{})
	if err != nil {
		t.Fatalf("unexpected error on empty slice: %v", err)
	}
	if emptyJSON != "[]" {
		t.Fatalf("expected %q, got %q", "[]", emptyJSON)
	}

	multiJSON, err := marshalTokenListJSON([]string{"tok-1", "tok-2"})
	if err != nil {
		t.Fatalf("unexpected error on populated slice: %v", err)
	}
	if multiJSON != `["tok-1","tok-2"]` {
		t.Fatalf("expected %q, got %q", `["tok-1","tok-2"]`, multiJSON)
	}
}
