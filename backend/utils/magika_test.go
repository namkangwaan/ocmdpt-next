package utils

import "testing"

func TestParseMagikaOutput_V1AndLegacy(t *testing.T) {
	v1Payload := []byte(`[
	  {
	    "path": "/tmp/t.pdf",
	    "result": {
	      "status": "ok",
	      "value": {
	        "output": {
	          "description": "PDF document",
	          "extensions": ["pdf"],
	          "group": "document",
	          "is_text": false,
	          "label": "PDF",
	          "mime_type": "application/pdf"
	        },
	        "score": 0.973
	      }
	    }
	  }
	]`)

	label, err := parseMagikaOutput(v1Payload)
	if err != nil {
		t.Fatalf("unexpected error on v1 payload: %v", err)
	}
	if label != "pdf" {
		t.Fatalf("expected label %q, got %q", "pdf", label)
	}

	legacyPayload := []byte(`[
	  {
	    "path": "/tmp/t.pdf",
	    "output": {
	      "ct_label": "pdf",
	      "score": 0.99,
	      "group": "document"
	    }
	  }
	]`)

	legacyLabel, err := parseMagikaOutput(legacyPayload)
	if err != nil {
		t.Fatalf("unexpected error on legacy payload: %v", err)
	}
	if legacyLabel != "pdf" {
		t.Fatalf("expected label %q, got %q", "pdf", legacyLabel)
	}
}

func TestParseMagikaOutput_Errors(t *testing.T) {
	if _, err := parseMagikaOutput([]byte(`[]`)); err == nil {
		t.Fatal("expected error for empty result array")
	}

	errStatusPayload := []byte(`[{"path":"/tmp/x","result":{"status":"error"}}]`)
	if _, err := parseMagikaOutput(errStatusPayload); err == nil {
		t.Fatal("expected error for non-ok magika status")
	}

	missingLabelPayload := []byte(`[{"path":"/tmp/x","result":{"status":"ok","value":{"output":{}}}}]`)
	if _, err := parseMagikaOutput(missingLabelPayload); err == nil {
		t.Fatal("expected error when resolved label is empty")
	}
}
