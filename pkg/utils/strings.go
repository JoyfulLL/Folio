package utils

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/md5"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"strings"
	"unicode"

	"golang.org/x/crypto/argon2"
	"golang.org/x/crypto/pbkdf2"

	"github.com/mayswind/ezbookkeeping/pkg/errs"
)

const (
	availableCharacters                      = "!#$&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}~"
	availableNumberAndLetters                = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
	availableNumberAndLowercaseLetters       = "0123456789abcdefghijklmnopqrstuvwxyz"
	availableCharactersLength                = len(availableCharacters)
	availableNumberAndLettersLength          = len(availableNumberAndLetters)
	availableNumberAndLowercaseLettersLength = len(availableNumberAndLowercaseLetters)

	passwordHashSize         = 44
	legacyPasswordHashSize   = 48
	legacyPasswordIterations = 10000
	argon2TimeIterations     = 2
	argon2MemoryKiB          = 19 * 1024
	argon2Threads            = 1

	// passwordHashPrefix starts with '$', which cannot appear in the legacy
	// base64 alphabet, so no legacy hash can ever be mistaken for this format.
	passwordHashPrefix = "$FOL2"
)

// SubString returns part of the source string according to start index and length
func SubString(str string, start int, length int) string {
	chars := []rune(str)
	realLength := len(chars)
	end := 0

	if start < 0 {
		start = realLength + start
	}

	end = start + length

	if start > end {
		start, end = end, start
	}

	if start < 0 {
		start = 0
	}

	if start > realLength {
		start = realLength
	}

	if end < 0 {
		end = 0
	}

	if end > realLength {
		end = realLength
	}

	return string(chars[start:end])
}

// ContainsAnyString returns whether the specified string contains any string of sub string slice
func ContainsAnyString(s string, substrs []string) bool {
	for i := 0; i < len(substrs); i++ {
		if strings.Index(s, substrs[i]) >= 0 {
			return true
		}
	}

	return false
}

// GetFirstLowerCharString returns the source string parameter, but makes the first character lower case
func GetFirstLowerCharString(s string) string {
	if s == "" {
		return s
	}

	chars := []rune(s)

	if unicode.IsLower(chars[0]) {
		return s
	}

	chars[0] = unicode.ToLower(chars[0])
	return string(chars)
}

// ContainsOnlyOneRune returns the source string only contains one character
func ContainsOnlyOneRune(s string, r rune) bool {
	if len(s) < 1 {
		return false
	}

	for i := 0; i < len(s); i++ {
		if rune(s[i]) != r {
			return false
		}
	}

	return true
}

// GetRandomString returns a random string of which length is n
func GetRandomString(n int) (string, error) {
	var result = make([]byte, n)

	for i := 0; i < n; i++ {
		index, err := GetRandomInteger(availableCharactersLength)

		if err != nil {
			return "", err
		}

		result[i] = availableCharacters[index]
	}

	return string(result), nil
}

// GetRandomNumberOrLetter returns a random string which only contains number or letter characters
func GetRandomNumberOrLetter(n int) (string, error) {
	var result = make([]byte, n)

	for i := 0; i < n; i++ {
		index, err := GetRandomInteger(availableNumberAndLettersLength)

		if err != nil {
			return "", err
		}

		result[i] = availableNumberAndLetters[index]
	}

	return string(result), nil
}

// GetRandomNumberOrLowercaseLetter returns a random string which only contains number or letter characters
func GetRandomNumberOrLowercaseLetter(n int) (string, error) {
	var result = make([]byte, n)

	for i := 0; i < n; i++ {
		index, err := GetRandomInteger(availableNumberAndLowercaseLettersLength)

		if err != nil {
			return "", err
		}

		result[i] = availableNumberAndLowercaseLetters[index]
	}

	return string(result), nil
}

// MD5Encode returns a hashed string by md5
func MD5Encode(data []byte) []byte {
	m := md5.New()
	m.Write(data)
	return m.Sum(nil)
}

// MD5EncodeToString returns a hashed string by md5
func MD5EncodeToString(data []byte) string {
	hash := MD5Encode(data)
	return hex.EncodeToString(hash)
}

// MD5EncodeToStringWithUidAndSalt returns a hashed string by md5 with uid and salt
func MD5EncodeToStringWithUidAndSalt(data []byte, uid int64, salt string) string {
	hash := MD5Encode(append(data, []byte(salt+Int64ToString(uid))...))
	hash = MD5Encode(append(hash, []byte(Int64ToString(uid)+salt)...))
	return hex.EncodeToString(hash)
}

// AESGCMEncrypt returns a encrypted string by aes-gcm
func AESGCMEncrypt(key []byte, plainText []byte) ([]byte, error) {
	block, err := aes.NewCipher(key)

	if err != nil {
		return nil, err
	}

	aesgcm, err := cipher.NewGCM(block)

	if err != nil {
		return nil, err
	}

	nonce := make([]byte, aesgcm.NonceSize())

	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}

	ciphertext := aesgcm.Seal(nil, nonce, plainText, nil)
	result := append(nonce, ciphertext...)

	return result, nil
}

// AESGCMDecrypt returns a decrypted string by aes-gcm
func AESGCMDecrypt(key []byte, ciphertext []byte) ([]byte, error) {
	block, err := aes.NewCipher(key)

	if err != nil {
		return nil, err
	}

	aesgcm, err := cipher.NewGCM(block)

	if err != nil {
		return nil, err
	}

	nonceSize := aesgcm.NonceSize()

	if len(ciphertext)-nonceSize <= 0 {
		return nil, errs.ErrCiphertextInvalid
	}

	nonce := ciphertext[:nonceSize]
	ciphertext = ciphertext[nonceSize:]

	plainText, err := aesgcm.Open(nil, nonce, ciphertext, nil)

	if err != nil {
		return nil, err
	}

	return plainText, nil
}

// EncodePassword returns a password hashed with Argon2id and prefixed with a version marker
func EncodePassword(password string, salt string) string {
	derivedPassword := argon2.IDKey([]byte(password), []byte(salt), argon2TimeIterations, argon2MemoryKiB, argon2Threads, passwordHashSize)
	return passwordHashPrefix + base64.RawStdEncoding.EncodeToString(derivedPassword)
}

// VerifyPassword returns whether the given password matches the encoded password,
// accepting both the current Argon2id format and the legacy PBKDF2 format
func VerifyPassword(password string, salt string, encodedPassword string) bool {
	if strings.HasPrefix(encodedPassword, passwordHashPrefix) {
		decodedPassword, err := base64.RawStdEncoding.DecodeString(strings.TrimPrefix(encodedPassword, passwordHashPrefix))

		if err != nil || len(decodedPassword) != passwordHashSize {
			return false
		}

		derivedPassword := argon2.IDKey([]byte(password), []byte(salt), argon2TimeIterations, argon2MemoryKiB, argon2Threads, passwordHashSize)
		return subtle.ConstantTimeCompare(derivedPassword, decodedPassword) == 1
	}

	return subtle.ConstantTimeCompare([]byte(encodedPassword), []byte(encodeLegacyPassword(password, salt))) == 1
}

// IsLegacyPasswordHash returns whether the encoded password needs to be rehashed
func IsLegacyPasswordHash(encodedPassword string) bool {
	return !strings.HasPrefix(encodedPassword, passwordHashPrefix)
}

// encodeLegacyPassword returns a password hashed with the deprecated PBKDF2 parameters
func encodeLegacyPassword(password string, salt string) string {
	encodedPassword := pbkdf2.Key([]byte(password), []byte(salt), legacyPasswordIterations, legacyPasswordHashSize, sha256.New) // 256^48 = 64^64
	return strings.TrimRight(base64.StdEncoding.EncodeToString(encodedPassword), "=")
}

// EncryptSecretToBase64 returns an encrypted secret encoded as Base64.
func EncryptSecretToBase64(secret string, key string) (string, error) {
	encryptedSecret, err := AESGCMEncrypt(MD5Encode([]byte(key)), []byte(secret)) // md5encode make the aes key's length to 16

	if err != nil {
		return "", err
	}

	return base64.StdEncoding.EncodeToString(encryptedSecret), nil
}

// EncryptSecretToHex returns an encrypted secret encoded as hexadecimal.
func EncryptSecretToHex(secret string, key string) (string, error) {
	encryptedSecret, err := AESGCMEncrypt(MD5Encode([]byte(key)), []byte(secret)) // md5encode make the aes key's length to 16

	if err != nil {
		return "", err
	}

	return hex.EncodeToString(encryptedSecret), nil
}

// DecryptSecretFromBase64 returns the decrypted secret from Base64 ciphertext.
func DecryptSecretFromBase64(encyptedSecret string, key string) (string, error) {
	encyptedData, err := base64.StdEncoding.DecodeString(encyptedSecret)

	if err != nil {
		return "", err
	}

	secret, err := AESGCMDecrypt(MD5Encode([]byte(key)), []byte(encyptedData))

	if err != nil {
		return "", err
	}

	return string(secret), nil
}

// DecryptSecretFromHex returns the decrypted secret from hexadecimal ciphertext.
func DecryptSecretFromHex(encryptedSecret string, key string) (string, error) {
	encryptedData, err := hex.DecodeString(encryptedSecret)

	if err != nil {
		return "", err
	}

	secret, err := AESGCMDecrypt(MD5Encode([]byte(key)), encryptedData)

	if err != nil {
		return "", err
	}

	return string(secret), nil
}
