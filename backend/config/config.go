package config

import (
	"os"
	"strconv"
)

type Config struct {
	DatabaseURL      string
	JWTSecret        string
	JWTSecretOld     string // Fallback for verification
	JWTRefreshSecret string
	Port             string
	SMTPHost         string
	SMTPPort         int
	SMTPUser         string
	SMTPPass         string
	SMTPFrom         string
	AppURL           string
	Env              string
	SaltKey          string
	SaltKeyOld       string // Fallback for password pepper / legacy decryption
	EncryptionKey    string // AES-256 key (>= 32 bytes) for ID card encryption

	// Concurrency, DB Pool & Rate Limit tuning (overridable via env for production)
	DBMaxOpenConns       int
	DBMaxIdleConns       int
	DBConnMaxLifetimeMin int
	DBConnMaxIdleTimeMin int
	RateLimitRPS         int
	RateLimitBurst       int
}

var C Config

func Load() {
	C = Config{
		DatabaseURL:      mustGetEnv("DATABASE_URL"),
		JWTSecret:        mustGetEnv("JWT_SECRET"),
		JWTSecretOld:     getEnv("JWT_SECRET_OLD", ""),
		JWTRefreshSecret: mustGetEnv("JWT_REFRESH_SECRET"),
		Port:             getEnv("PORT", "8090"),
		SMTPHost:         getEnv("SMTP_HOST", "localhost"),
		SMTPPort:         getEnvInt("SMTP_PORT", 587),
		SMTPUser:         getEnv("SMTP_USER", ""),
		SMTPPass:         getEnv("SMTP_PASS", ""),
		SMTPFrom:         getEnv("SMTP_FROM", "noreply@otepc.go.th"),
		AppURL:           getEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000"),
		Env:              getEnv("NODE_ENV", "development"),
		SaltKey:          mustGetEnv("SALT_KEY"),
		SaltKeyOld:       getEnv("SALT_KEY_OLD", ""),
		EncryptionKey:    mustGetEnv("ENCRYPTION_KEY"),

		DBMaxOpenConns:       getEnvInt("DB_MAX_OPEN_CONNS", 50),
		DBMaxIdleConns:       getEnvInt("DB_MAX_IDLE_CONNS", 25),
		DBConnMaxLifetimeMin: getEnvInt("DB_CONN_MAX_LIFETIME_MIN", 60),
		DBConnMaxIdleTimeMin: getEnvInt("DB_CONN_MAX_IDLE_TIME_MIN", 15),
		RateLimitRPS:         getEnvInt("RATE_LIMIT_RPS", 0),
		RateLimitBurst:       getEnvInt("RATE_LIMIT_BURST", 0),
	}
	if len(C.EncryptionKey) < 32 {
		panic("ENCRYPTION_KEY must be at least 32 bytes")
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// mustGetEnv fails fast if a required secret is not set.
// Security: prevents startup with empty/default credentials.
func mustGetEnv(key string) string {
	v := os.Getenv(key)
	if v == "" {
		panic("required environment variable is not set: " + key)
	}
	return v
}

func getEnvInt(key string, fallback int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return fallback
}
