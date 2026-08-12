package middleware

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
)

const testSecret = "test-secret-do-not-use-in-production"

func signedToken(t *testing.T, secret string, accountID string, expiry time.Duration) string {
	t.Helper()
	claims := JWTClaims{
		AccountID: accountID,
		Phone:     "+911234567890",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(expiry)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	s, err := token.SignedString([]byte(secret))
	if err != nil {
		t.Fatalf("failed to sign test token: %v", err)
	}
	return s
}

func appWithAuth(handler fiber.Handler) *fiber.App {
	app := fiber.New()
	app.Get("/protected", handler, func(c *fiber.Ctx) error {
		id, _ := c.Locals("accountId").(string)
		return c.SendString(id)
	})
	return app
}

func doRequest(t *testing.T, app *fiber.App, authHeader string) (int, string) {
	t.Helper()
	req := httptest.NewRequest("GET", "/protected", nil)
	if authHeader != "" {
		req.Header.Set("Authorization", authHeader)
	}
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer resp.Body.Close()

	buf := make([]byte, 256)
	n, _ := resp.Body.Read(buf)
	return resp.StatusCode, string(buf[:n])
}

func TestAuthMiddlewareAcceptsValidToken(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))
	token := signedToken(t, testSecret, "account-123", time.Hour)

	status, body := doRequest(t, app, "Bearer "+token)
	if status != fiber.StatusOK {
		t.Fatalf("status = %d, want 200", status)
	}
	if body != "account-123" {
		t.Errorf("accountId in context = %q, want %q", body, "account-123")
	}
}

func TestAuthMiddlewareRejectsMissingHeader(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))
	if status, _ := doRequest(t, app, ""); status != fiber.StatusUnauthorized {
		t.Errorf("status = %d, want 401", status)
	}
}

func TestAuthMiddlewareRejectsMalformedHeader(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))
	token := signedToken(t, testSecret, "account-123", time.Hour)

	cases := []struct {
		name   string
		header string
	}{
		{"no scheme", token},
		{"wrong scheme", "Basic " + token},
		{"lowercase bearer", "bearer " + token},
		{"too many parts", "Bearer " + token + " extra"},
		{"scheme only", "Bearer"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if status, _ := doRequest(t, app, c.header); status != fiber.StatusUnauthorized {
				t.Errorf("status = %d, want 401", status)
			}
		})
	}
}

func TestAuthMiddlewareRejectsWrongSecret(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))
	forged := signedToken(t, "some-other-secret", "account-123", time.Hour)

	if status, _ := doRequest(t, app, "Bearer "+forged); status != fiber.StatusUnauthorized {
		t.Errorf("status = %d, want 401 for token signed with the wrong key", status)
	}
}

func TestAuthMiddlewareRejectsExpiredToken(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))
	expired := signedToken(t, testSecret, "account-123", -time.Hour)

	if status, _ := doRequest(t, app, "Bearer "+expired); status != fiber.StatusUnauthorized {
		t.Errorf("status = %d, want 401 for expired token", status)
	}
}

// Algorithm confusion: a token with "alg": "none" must never be accepted.
func TestAuthMiddlewareRejectsUnsignedToken(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))

	claims := JWTClaims{
		AccountID: "attacker",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	}
	unsigned, err := jwt.NewWithClaims(jwt.SigningMethodNone, claims).
		SignedString(jwt.UnsafeAllowNoneSignatureType)
	if err != nil {
		t.Fatalf("failed to build unsigned token: %v", err)
	}

	if status, _ := doRequest(t, app, "Bearer "+unsigned); status != fiber.StatusUnauthorized {
		t.Errorf("status = %d, want 401 for alg=none token", status)
	}
}

func TestAuthMiddlewareRejectsGarbage(t *testing.T) {
	app := appWithAuth(AuthMiddleware(testSecret))
	for _, tok := range []string{"not.a.token", "aaa", "..", "eyJhbGciOiJIUzI1NiJ9"} {
		if status, _ := doRequest(t, app, "Bearer "+tok); status != fiber.StatusUnauthorized {
			t.Errorf("status = %d for %q, want 401", status, tok)
		}
	}
}

func TestOptionalAuthAllowsAnonymous(t *testing.T) {
	app := appWithAuth(OptionalAuth(testSecret))

	status, body := doRequest(t, app, "")
	if status != fiber.StatusOK {
		t.Fatalf("status = %d, want 200 for anonymous request", status)
	}
	if body != "" {
		t.Errorf("accountId = %q, want empty for anonymous request", body)
	}
}

func TestOptionalAuthPopulatesContextWhenValid(t *testing.T) {
	app := appWithAuth(OptionalAuth(testSecret))
	token := signedToken(t, testSecret, "account-456", time.Hour)

	status, body := doRequest(t, app, "Bearer "+token)
	if status != fiber.StatusOK {
		t.Fatalf("status = %d, want 200", status)
	}
	if body != "account-456" {
		t.Errorf("accountId = %q, want account-456", body)
	}
}

// OptionalAuth must let the request through, but must not trust a bad token.
func TestOptionalAuthIgnoresInvalidToken(t *testing.T) {
	app := appWithAuth(OptionalAuth(testSecret))
	forged := signedToken(t, "wrong-secret", "attacker", time.Hour)

	status, body := doRequest(t, app, "Bearer "+forged)
	if status != fiber.StatusOK {
		t.Fatalf("status = %d, want 200", status)
	}
	if body != "" {
		t.Errorf("accountId = %q, want empty — a forged token must not populate context", body)
	}
}
