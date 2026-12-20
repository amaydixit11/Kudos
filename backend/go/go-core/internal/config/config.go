// internal/config/config.go (ADD TO EXISTING)
package config

import (
	"fmt"
	"os"
	"strconv"

	"kudos/go-core/internal/economy"

	"github.com/joho/godotenv"
)

type Config struct {
	ServerPort  string
	DatabaseURL string
	JWTSecret   string
	Environment string

	// Token Economics
	Economy      *economy.Rules // like split, tax and stipend rules, picked by ECONOMY
	UnlikeWindow int            // 5 minutes
	CommentCost  float64        // 0.5 tokens per comment
	FreeComments int            // 2 per day
	PostCost     float64        // 1.0 token per post
	FreePosts    int            // 1 per day

	// Jobs Configuration
	DecayRate           float64 // 2% weekly (0.02)
	DecayMinDays        int     // 7 days
	TaxDay              int     // 0 = Sunday
	StipendDay          int     // 0 = Sunday
	QueueUpdateInterval int     // Hours between queue updates
}

func Load() (*Config, error) {
	// Load .env file if exists
	_ = godotenv.Load()

	rules, err := economy.Load(getEnv("ECONOMY", "closed"))
	if err != nil {
		return nil, err
	}
	// New accounts get their tokens from the column default in schema.sql.
	if rules.StartingTokens != 100 {
		return nil, fmt.Errorf("economy %q starts users at %g tokens, but schema.sql gives them 100", rules.Name, rules.StartingTokens)
	}

	cfg := &Config{
		ServerPort:  getEnv("JOBS_PORT", "4004"), // Jobs service on 4004
		DatabaseURL: getEnv("DATABASE_URL", ""),
		JWTSecret:   getEnv("JWT_SECRET", ""),
		Environment: getEnv("NODE_ENV", "development"),

		// Token Economics
		Economy:             rules,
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
