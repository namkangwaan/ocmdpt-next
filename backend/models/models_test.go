package models

import "testing"

func TestIsValidTransition_WorkflowAndGuards(t *testing.T) {
	validTransitions := []struct {
		from OrderStatus
		to   OrderStatus
	}{
		{StatusDraft, StatusReceived},
		{StatusReceived, StatusAssigned},
		{StatusAssigned, StatusAuditing},
		{StatusAuditing, StatusAuditFinished},
		{StatusAuditFinished, StatusRequestingInfo},
		{StatusRequestingInfo, StatusInfoReceived},
		{StatusInfoReceived, StatusWaitingApproval},
		{StatusWaitingApproval, StatusProposed},
	}

	for _, tc := range validTransitions {
		if !IsValidTransition(tc.from, tc.to) {
			t.Errorf("expected transition %s -> %s to be valid", tc.from, tc.to)
		}
	}

	invalidTransitions := []struct {
		from OrderStatus
		to   OrderStatus
	}{
		{StatusDraft, StatusAuditing},
		{StatusReceived, StatusAuditing},
		{StatusProposed, StatusAuditing},
		{StatusAuditing, StatusRequestingInfo},
		{StatusAssigned, StatusProposed},
	}

	for _, tc := range invalidTransitions {
		if IsValidTransition(tc.from, tc.to) {
			t.Errorf("expected transition %s -> %s to be invalid", tc.from, tc.to)
		}
	}
}

func TestStatusLabels_AllStatusesPresent(t *testing.T) {
	allStatuses := []OrderStatus{
		StatusDraft,
		StatusReceived,
		StatusAssigned,
		StatusAuditing,
		StatusAuditFinished,
		StatusRequestingInfo,
		StatusInfoReceived,
		StatusWaitingApproval,
		StatusProposed,
	}

	for _, st := range allStatuses {
		label, ok := StatusLabels[st]
		if !ok || label == "" {
			t.Errorf("expected non-empty label for status %s", st)
		}
	}
}

func TestInfoRequestStatusConstants(t *testing.T) {
	cases := map[InfoRequestStatus]string{
		InfoReqPendingHead:  "PENDING_HEAD",
		InfoReqApprovedSent: "APPROVED_SENT",
		InfoReqRejected:     "REJECTED",
		InfoReqResponded:    "RESPONDED",
	}

	for got, want := range cases {
		if string(got) != want {
			t.Errorf("expected %q, got %q", want, got)
		}
	}
}
