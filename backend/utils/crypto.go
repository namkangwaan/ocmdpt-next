package utils

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"io"

	"github.com/ocmdpt/backend/config"
	"golang.org/x/crypto/bcrypt"
)

// ── Password Hashing with Pepper (SALT_KEY Rotation) ─────────────────

func HashPasswordWithPepper(password string) (string, error) {
	// Always use the CURRENT SaltKey for new hashes
	pepper := config.C.SaltKey
	saltedPassword := password + pepper
	bytes, err := bcrypt.GenerateFromPassword([]byte(saltedPassword), 12)
	return string(bytes), err
}

func CheckPasswordWithPepper(password, hash string) bool {
	// 1. Try with CURRENT pepper
	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password+config.C.SaltKey)); err == nil {
		return true
	}

	// 2. If failed, try with OLD pepper (if configured)
	if config.C.SaltKeyOld != "" {
		if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(password+config.C.SaltKeyOld)); err == nil {
			return true
		}
	}

	return false
}

// ── AES-256-GCM Encryption for ID Card (Secret Rotation Ready) ───────

func getEncryptionKey() ([]byte, error) {
	keyStr := config.C.EncryptionKey
	if len(keyStr) < 32 {
		return nil, errors.New("Encryption key must be at least 32 bytes")
	}
	return []byte(keyStr[:32]), nil
}

func Encrypt(text string) (string, error) {
	key, err := getEncryptionKey()
	if err != nil {
		return "", err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(text), nil)
	return base64.StdEncoding.EncodeToString(ciphertext), nil
}

func Decrypt(cryptoText string) (string, error) {
	data, err := base64.StdEncoding.DecodeString(cryptoText)
	if err != nil {
		return "", err
	}

	// 1. Try Decrypt with the dedicated ENCRYPTION_KEY
	plaintext, err := decryptWithKey(data, config.C.EncryptionKey)
	if err == nil {
		return plaintext, nil
	}

	// 2. Legacy: data written before ENCRYPTION_KEY existed used SALT_KEY
	if plaintext, err := decryptWithKey(data, config.C.SaltKey); err == nil {
		return plaintext, nil
	}

	// 3. Legacy: previous SALT_KEY (rotation)
	if config.C.SaltKeyOld != "" {
		if plaintext, err := decryptWithKey(data, config.C.SaltKeyOld); err == nil {
			return plaintext, nil
		}
	}

	return "", errors.New("decryption failed with all available keys")
}

func decryptWithKey(data []byte, keyStr string) (string, error) {
	if len(keyStr) < 32 {
		return "", errors.New("key too short")
	}
	key := []byte(keyStr[:32])

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonceSize := gcm.NonceSize()
	if len(data) < nonceSize {
		return "", errors.New("ciphertext too short")
	}

	nonce, ciphertext := data[:nonceSize], data[nonceSize:]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", err
	}

	return string(plaintext), nil
}
