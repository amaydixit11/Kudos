package config

import (
	"fmt"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	ServerPort  string
	DatabaseURL string
	JWTSecret   string
	Environment string

	// Token Economics
	CreatorShare    float64 // 60%
	GovernmentShare float64 // 30%
	BurnShare       float64 // 10%
	UnlikeWindow    int     // 5 minutes
	CommentCost     float64 // 1 token
	FreeComments    int     // 2 per day
}

func Load() (*Config, error) {
	// Load .env file if exists (for local development)
	_ = godotenv.Load()

	cfg := &Config{
		ServerPort:  getEnv("PORT", "4003"),
		DatabaseURL: getEnv("DATABASE_URL", ""),
		JWTSecret:   getEnv("JWT_SECRET", ""),
		Environment: getEnv("NODE_ENV", "development"),

		// Token Economics
		CreatorShare:    0.60,
		GovernmentShare: 0.30,
		BurnShare:       0.10,
		UnlikeWindow:    5, // minutes
		CommentCost:     1.0,
		FreeComments:    2,
	}

	// Validate required fields
	if cfg.DatabaseURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.JWTSecret == "" {
		return nil, fmt.Errorf("JWT_SECRET is required")
	}

	return cfg, nil
}

func getEnv(key, defaultVal string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return defaultVal
}

func getEnvInt(key string, defaultVal int) int {
	if val := os.Getenv(key); val != "" {
		if i, err := strconv.Atoi(val); err == nil {
			return i
		}
	}
	return defaultVal
}
