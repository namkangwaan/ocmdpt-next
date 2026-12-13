package models

import (
	"reflect"
	"testing"
)

func TestRoleListValueAndScan(t *testing.T) {
	var empty RoleList
	val, err := empty.Value()
	if err != nil {
		t.Fatalf("empty.Value() error = %v", err)
	}
	if val != "[]" {
		t.Fatalf("empty.Value() = %v, want []", val)
	}

	populated := RoleList{RoleStaff, RoleHead}
	val, err = populated.Value()
	if err != nil {
		t.Fatalf("populated.Value() error = %v", err)
	}
	if val != `["STAFF","HEAD"]` {
		t.Fatalf("populated.Value() = %v, want [\"STAFF\",\"HEAD\"]", val)
	}

	var scanned RoleList
	if err := scanned.Scan([]byte(`["STAFF","CLERK"]`)); err != nil {
		t.Fatalf("scanned.Scan() error = %v", err)
	}
	if !reflect.DeepEqual(scanned, RoleList{RoleStaff, RoleClerk}) {
		t.Fatalf("scanned = %v, want [STAFF CLERK]", scanned)
	}

	if err := scanned.Scan(nil); err != nil {
		t.Fatalf("scanned.Scan(nil) error = %v", err)
	}
	if len(scanned) != 0 {
		t.Fatalf("scanned after nil = %v, want empty", scanned)
	}
}

func TestUserAllRolesAndHasRole(t *testing.T) {
	u := User{
		Role:       RoleClerk,
		ExtraRoles: RoleList{RoleStaff, RoleClerk, "", RoleStaff},
	}

	want := []Role{RoleClerk, RoleStaff}
	if got := u.AllRoles(); !reflect.DeepEqual(got, want) {
		t.Fatalf("AllRoles() = %v, want %v", got, want)
	}

	if !u.HasRole(RoleClerk) || !u.HasRole(RoleStaff) {
		t.Fatalf("expected user to have both CLERK and STAFF")
	}
	if u.HasRole(RoleAdmin) || u.HasRole("") {
		t.Fatalf("unexpected HasRole true for non-assigned/empty role")
	}
}
