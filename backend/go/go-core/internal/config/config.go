// internal/config/config.go (ADD TO EXISTING)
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
	GovernmentShare float64 // 40%
	BurnShare       float64 // 0%: destroying tokens drains the economy
	UnlikeWindow    int     // 5 minutes
	CommentCost     float64 // 0.5 tokens per comment
	FreeComments    int     // 2 per day
	PostCost        float64 // 1.0 token per post
	FreePosts       int     // 1 per day

	// Jobs Configuration
	DecayRate           float64 // 2% weekly (0.02)
	DecayMinDays        int     // 7 days
	TaxDay              int     // 0 = Sunday
	StipendDay          int     // 0 = Sunday
	QueueUpdateInterval int     // Hours between queue updates

	// Tax Brackets
	TaxExemptThreshold float64 // 200 tokens
	TaxLowThreshold    float64 // 500 tokens
	TaxMediumThreshold float64 // 1000 tokens
	TaxHighThreshold   float64 // 2000 tokens

	// Stipend Configuration
	StipendPoolPercent float64 // 80% of gov pool
	EngagementBonus    float64 // 10 tokens
	NewUserBonus       float64 // 20 tokens
	NewUserWeeks       int     // 4 weeks
}

func Load() (*Config, error) {
	// Load .env file if exists
	_ = godotenv.Load()

	cfg := &Config{
		ServerPort:  getEnv("JOBS_PORT", "4004"), // Jobs service on 4004
		DatabaseURL: getEnv("DATABASE_URL", ""),
		JWTSecret:   getEnv("JWT_SECRET", ""),
		Environment: getEnv("NODE_ENV", "development"),

		// Token Economics
		CreatorShare:        0.60,
		GovernmentShare:     0.40,
		BurnShare:           0,
		UnlikeWindow:        5,
		CommentCost:         0.5,
		FreeComments:        2,
		PostCost:            1.0,
		FreePosts:           1,
		DecayRate:           0.02, // 2% per week
		DecayMinDays:        7,
		TaxDay:              0, // Sunday
		StipendDay:          0, // Sunday
		QueueUpdateInterval: 1, // Every hour

		// Tax Configuration
		TaxExemptThreshold: 200.0,
		TaxLowThreshold:    500.0,
		TaxMediumThreshold: 1000.0,
		TaxHighThreshold:   2000.0,

		// Stipend Configuration
		StipendPoolPercent: 0.80, // 80%
		EngagementBonus:    10.0,
		NewUserBonus:       20.0,
		NewUserWeeks:       4,
	}

	// Validate required fields
	if cfg.DatabaseURL == "" {
		return nil, fmt.Errorf("DATABASE_URL is required")
	}

	return cfg, nil
}

func getEnv(key, defaultVal string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return defaultVal
}

func getEnvFloat(key string, defaultVal float64) float64 {
	if val := os.Getenv(key); val != "" {
		if f, err := strconv.ParseFloat(val, 64); err == nil {
			return f
		}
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
