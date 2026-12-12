package handlers

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

// errStateConflict marks a conditional update that matched no row because another
// request changed the record first.
var errStateConflict = errors.New("state changed concurrently")

// isUniqueViolation reports whether err is a Postgres unique-constraint violation (SQLSTATE 23505).
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
