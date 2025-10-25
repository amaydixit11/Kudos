package feed

import (
	"time"
)

// Queue level constants
const (
	QueueHot    = 0 // 0-48 hours, highest visibility
	QueueWarm   = 1 // Days 3-14, moderate visibility
	QueueCold   = 2 // Weeks 3-8, lower visibility
	QueueFrozen = 3 // Archive
)

// Post represents a feed post with all necessary data
type Post struct {
	PostID              string
	PageID              string
	Username            string
	DisplayName         string
	AvatarURL           *string
	Content             string
	TotalTokensReceived float64
	UniqueSpendersCount int
	CommentsCount       int
	ViewsCount          int64
	QueueLevel          int
	VisibilityScore     float64
	EngagementVelocity  float64
	CreatedAt           time.Time
	UpdatedAt           time.Time
	HasSpent            *bool
	TokensSpentByMe     *float64
}

// FeedRequest represents a feed query
type FeedRequest struct {
	AccountID   *string
	QueueLevels []int
	Limit       int
	Offset      int
	SortBy      string
}

// PersonalizedFeedRequest represents a personalized feed query
type PersonalizedFeedRequest struct {
	AccountID     string
	Limit         int
	Offset        int
	MinTokens     *float64
	MaxQueueLevel *int
}

// TrendingRequest represents a trending posts query
type TrendingRequest struct {
	TimeWindow string // "hour", "day", "week"
	Limit      int
}

// FeedResponse represents the feed result
type FeedResponse struct {
	Posts             []Post
	Total             int
	Limit             int
	Offset            int
	HasMore           bool
	QueueDistribution *QueueDistribution
}

// QueueDistribution shows post distribution across queues
type QueueDistribution struct {
	Queue0 int
	Queue1 int
	Queue2 int
}

// UserSpendingPattern represents a user's token spending behavior
type UserSpendingPattern struct {
	AccountID       string
	PostsSpentOn    []string
	TotalSpent      float64
	AverageAmount   float64
	PreferredTopics []string
}
