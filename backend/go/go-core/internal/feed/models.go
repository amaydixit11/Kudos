// internal/feed/models.go
package feed

import (
	"time"
)

// ============================================================================
// QUEUE LEVELS (MLFQ)
// ============================================================================

type QueueLevel int

const (
	QueueHot    QueueLevel = 0 // 0-48 hours, highest visibility
	QueueWarm   QueueLevel = 1 // Days 3-14, moderate visibility
	QueueCold   QueueLevel = 2 // Weeks 3-8, lower visibility
	QueueFrozen QueueLevel = 3 // Archive (2+ months)
)

// Queue thresholds
const (
	// Engagement velocity (tokens per hour)
	PromotionThreshold = 2.0 // Promote if velocity > 2 tokens/hour
	DemotionThreshold  = 0.1 // Demote if velocity < 0.1 tokens/hour

	// Time thresholds
	HotQueueMaxHours  = 48   // Max 48 hours in hot queue
	WarmQueueMaxHours = 336  // Max 14 days in warm queue
	ColdQueueMaxHours = 1344 // Max 56 days (8 weeks) in cold queue

	// Visibility score multipliers
	HotQueueMultiplier    = 2.0
	WarmQueueMultiplier   = 1.5
	ColdQueueMultiplier   = 1.0
	FrozenQueueMultiplier = 0.3
)

// ============================================================================
// FEED POST
// ============================================================================

type FeedPost struct {
	PostID    string `json:"post_id"`
	PageID    string `json:"page_id"`
	AccountID string `json:"account_id"`

	// Author info
	Username    string  `json:"username"`
	DisplayName string  `json:"display_name"`
	AvatarURL   *string `json:"avatar_url,omitempty"`

	// Content
	Content string `json:"content"`

	// Token metrics
	TotalTokensReceived float64 `json:"total_tokens_received"`
	UniqueSpendersCount int     `json:"unique_spenders_count"`

	// Engagement
	CommentsCount int   `json:"comments_count"`
	ViewsCount    int64 `json:"views_count"`

	// Queue & Ranking
	QueueLevel         int       `json:"queue_level"`
	QueueEnteredAt     time.Time `json:"queue_entered_at"`
	VisibilityScore    float64   `json:"visibility_score"`
	EngagementVelocity float64   `json:"engagement_velocity"`

	// Timestamps
	CreatedAt           time.Time  `json:"created_at"`
	UpdatedAt           time.Time  `json:"updated_at"`
	LastTokenReceivedAt *time.Time `json:"last_token_received_at,omitempty"`

	// User-specific (optional)
	HasSpent        *bool    `json:"has_spent,omitempty"`
	TokensSpentByMe *float64 `json:"tokens_spent_by_me,omitempty"`
}

// ============================================================================
// QUEUE TRANSITION
// ============================================================================

type QueueTransition struct {
	PostID    string
	OldLevel  QueueLevel
	NewLevel  QueueLevel
	Reason    string
	Timestamp time.Time
}

// ============================================================================
// FEED CONFIGURATION
// ============================================================================

type FeedConfig struct {
	// Global feed mix
	HotQueuePercentage  float64 // 70% from hot queue
	WarmQueuePercentage float64 // 30% from warm queue

	// Personalization
	PersonalizedMixRatio float64 // 50% personalized, 50% global

	// Cache settings
	CacheTTL time.Duration

	// Pagination
	DefaultLimit int
	MaxLimit     int
}

// Default configuration
var DefaultFeedConfig = FeedConfig{
	HotQueuePercentage:   0.7,
	WarmQueuePercentage:  0.3,
	PersonalizedMixRatio: 0.5,
	CacheTTL:             5 * time.Minute,
	DefaultLimit:         20,
	MaxLimit:             100,
}

// ============================================================================
// RANKING FACTORS
// ============================================================================

type RankingFactors struct {
	TokenScore      float64 // Total tokens received
	RecencyScore    float64 // How recent the post is
	VelocityScore   float64 // Tokens per hour
	QueueMultiplier float64 // Based on queue level
}

// Weights for visibility score calculation
const (
	TokenWeight    = 0.5
	RecencyWeight  = 0.3
	VelocityWeight = 0.2
)

// ============================================================================
// USER PREFERENCE
// ============================================================================

type UserPreference struct {
	AccountID       string
	MinTokens       *float64
	MaxQueueLevel   *int
	PreferredTopics []string // Future: topic preferences
	BlockedUsers    []string // Future: content filtering
}

// ============================================================================
// FEED STATISTICS
// ============================================================================

type FeedStats struct {
	TotalPosts         int
	QueueDistribution  map[QueueLevel]int
	AvgVisibilityScore float64
	PostsPromotedToday int
	PostsDemotedToday  int
	PostsArchivedToday int
}

// ============================================================================
// CACHE KEYS
// ============================================================================

const (
	CacheKeyGlobalFeed       = "feed:global:%d:%d"      // offset:limit
	CacheKeyPersonalizedFeed = "feed:personal:%s:%d:%d" // accountID:offset:limit
	CacheKeyTrendingFeed     = "feed:trending:%s:%d"    // timeWindow:limit
	CacheKeyQueueFeed        = "feed:queue:%d:%d:%d"    // queueLevel:offset:limit
	CacheKeyFeedStats        = "feed:stats"
	CacheKeyPostScore        = "post:score:%s" // postID
)
