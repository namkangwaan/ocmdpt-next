package utils

import (
	"encoding/json"
	"fmt"
	"os/exec"
	"strings"
)

type magikaOutputBlock struct {
	CType       string  `json:"ct_label"`
	Label       string  `json:"label"`
	Score       float64 `json:"score"`
	Description string  `json:"group"`
}

// MagikaResult represents the output from Google Magika CLI (supports both v0.5 and v1.x schemas).
type MagikaResult struct {
	Path   string            `json:"path"`
	Output magikaOutputBlock `json:"output"`
	Result struct {
		Status string `json:"status"`
		Value  struct {
			Output magikaOutputBlock `json:"output"`
			Score  float64           `json:"score"`
		} `json:"value"`
	} `json:"result"`
}

func parseMagikaOutput(output []byte) (string, error) {
	var results []MagikaResult
	if err := json.Unmarshal(output, &results); err != nil {
		return "", fmt.Errorf("failed to parse magika output: %v", err)
	}
	if len(results) == 0 {
		return "", fmt.Errorf("no identification results from magika")
	}

	first := results[0]
	if status := strings.TrimSpace(first.Result.Status); status != "" && !strings.EqualFold(status, "ok") {
		return "", fmt.Errorf("magika scan status: %s", status)
	}

	for _, candidate := range []string{
		first.Result.Value.Output.Label,
		first.Result.Value.Output.CType,
		first.Output.Label,
		first.Output.CType,
	} {
		if trimmed := strings.TrimSpace(candidate); trimmed != "" {
			return strings.ToLower(trimmed), nil
		}
	}

	return "", fmt.Errorf("magika output did not include a file type label")
}

// IdentifyFileType uses Google Magika AI to detect the real content type of a file.
// It returns the content type label (e.g., "pdf", "docx") and an error if detection fails.
func IdentifyFileType(filePath string) (string, error) {
	// Command: magika <path> --json
	cmd := exec.Command("magika", filePath, "--json")
	output, err := cmd.CombinedOutput()
	if err != nil {
		return "", fmt.Errorf("magika execution failed: %v (output: %s)", err, string(output))
	}

	return parseMagikaOutput(output)
}

// IsValidPDF checks if the file is a REAL PDF according to Google Magika AI.
func IsValidPDF(filePath string) error {
	label, err := IdentifyFileType(filePath)
	if err != nil {
		return err
	}

	if label != "pdf" {
		return fmt.Errorf("ไฟล์ถูกปลอมแปลงหรือมีโครงสร้างไม่ถูกต้อง (Magika Detected: %s)", label)
	}

	return nil
}
