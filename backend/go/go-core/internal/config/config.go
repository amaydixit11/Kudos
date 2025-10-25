// internal/config/config.go (ADD TO EXISTING)
package config

import (
	"fmt"
	"os"
	"strconv"
	"time"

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

	FeedServicePort string
	RedisURL        string
	FeedConfig      FeedConfiguration
}
type FeedConfiguration struct {
	// Global feed mix
	HotQueuePercentage  float64 // 70% from hot queue
	WarmQueuePercentage float64 // 30% from warm queue

	// Personalization
	PersonalizedMixRatio float64 // 50% personalized, 50% global

	// Cache settings
	CacheTTL time.Duration // 5 minutes default

	// Pagination
	DefaultLimit int // 20 default
	MaxLimit     int // 100 max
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
		CreatorShare:    0.60,
		GovernmentShare: 0.30,
		BurnShare:       0.10,
		UnlikeWindow:    5,
		CommentCost:     1.0,
		FreeComments:    2,

		// Jobs Configuration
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

		FeedServicePort: getEnv("FEED_SERVICE_PORT", "50052"),
		RedisURL:        getEnv("REDIS_URL", "redis://localhost:6379/0"),

		FeedConfig: FeedConfiguration{
			HotQueuePercentage:   getEnvFloat("FEED_HOT_PERCENTAGE", 0.7),
			WarmQueuePercentage:  getEnvFloat("FEED_WARM_PERCENTAGE", 0.3),
			PersonalizedMixRatio: getEnvFloat("FEED_PERSONALIZED_RATIO", 0.5),
			CacheTTL:             time.Duration(getEnvInt("FEED_CACHE_TTL_MINUTES", 5)) * time.Minute,
			DefaultLimit:         getEnvInt("FEED_DEFAULT_LIMIT", 20),
			MaxLimit:             getEnvInt("FEED_MAX_LIMIT", 100),
		},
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
