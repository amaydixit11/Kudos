package feed

import (
	"context"
	"fmt"
	"math"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Service struct {
	repo *Repository
}

func NewService(db *pgxpool.Pool) *Service {
	return &Service{
		repo: NewRepository(db),
	}
}

// GetGlobalFeed returns the main feed with MLFQ prioritization
func (s *Service) GetGlobalFeed(ctx context.Context, req *FeedRequest) (*FeedResponse, error) {
	// Default to hot + warm queues if not specified
	queueLevels := req.QueueLevels
	if len(queueLevels) == 0 {
		queueLevels = []int{QueueHot, QueueWarm}
	}

	// Sort by visibility score by default
	sortBy := req.SortBy
	if sortBy == "" {
		sortBy = "visibility_score"
	}

	// Get posts
	posts, err := s.repo.GetPostsByQueue(ctx, queueLevels, req.Limit, req.Offset, sortBy, req.AccountID)
	if err != nil {
		return nil, fmt.Errorf("failed to get global feed: %w", err)
	}

	// Get total count
	total, err := s.repo.CountPostsByQueue(ctx, queueLevels)
	if err != nil {
		return nil, err
	}

	// Get queue distribution
	dist, err := s.repo.GetQueueDistribution(ctx)
	if err != nil {
		return nil, err
	}

	return &FeedResponse{
		Posts:             posts,
		Total:             total,
		Limit:             req.Limit,
		Offset:            req.Offset,
		HasMore:           req.Offset+req.Limit < total,
		QueueDistribution: dist,
	}, nil
}

// GetPersonalizedFeed returns a personalized feed based on user behavior
func (s *Service) GetPersonalizedFeed(ctx context.Context, req *PersonalizedFeedRequest) (*FeedResponse, error) {
	// Get user's spending pattern
	pattern, err := s.repo.GetUserSpendingPattern(ctx, req.AccountID)
	if err != nil {
		return nil, err
	}

	var personalizedPosts []Post

	// If user has spending history, find similar users
	if len(pattern.PostsSpentOn) > 0 {
		// Find similar users
		similarUsers, err := s.repo.GetSimilarUsers(ctx, req.AccountID, 10)
		if err != nil {
			return nil, err
		}

		// Get posts similar users spent on
		if len(similarUsers) > 0 {
			recommendedPosts, err := s.repo.GetPostsLikedBySimilarUsers(ctx, similarUsers, req.AccountID, req.Limit/2)
			if err != nil {
				return nil, err
			}
			personalizedPosts = append(personalizedPosts, recommendedPosts...)
		}
	}

	// Fill remaining with global feed
	remainingLimit := req.Limit - len(personalizedPosts)
	if remainingLimit > 0 {
		globalReq := &FeedRequest{
			AccountID:   &req.AccountID,
			QueueLevels: []int{QueueHot, QueueWarm},
			Limit:       remainingLimit,
			Offset:      0,
			SortBy:      "visibility_score",
		}

		globalFeed, err := s.GetGlobalFeed(ctx, globalReq)
		if err != nil {
			return nil, err
		}

		// Merge posts, avoiding duplicates
		existingIDs := make(map[string]bool)
		for _, p := range personalizedPosts {
			existingIDs[p.PostID] = true
		}

		for _, p := range globalFeed.Posts {
			if !existingIDs[p.PostID] {
				personalizedPosts = append(personalizedPosts, p)
			}
		}
	}

	return &FeedResponse{
		Posts:   personalizedPosts,
		Total:   len(personalizedPosts),
		Limit:   req.Limit,
		Offset:  req.Offset,
		HasMore: false,
	}, nil
}

// GetTrendingPosts returns posts with high engagement velocity
func (s *Service) GetTrendingPosts(ctx context.Context, req *TrendingRequest) (*FeedResponse, error) {
	posts, err := s.repo.GetTrendingPosts(ctx, req.TimeWindow, req.Limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get trending posts: %w", err)
	}

	return &FeedResponse{
		Posts:   posts,
		Total:   len(posts),
		Limit:   req.Limit,
		Offset:  0,
		HasMore: false,
	}, nil
}

// CalculateVisibilityScore calculates visibility score for a post
func CalculateVisibilityScore(post Post) float64 {
	// Calculate recency score (decays over time)
	hoursSinceCreation := time.Since(post.CreatedAt).Hours()
	recencyScore := 1.0 / (1.0 + (hoursSinceCreation / 24.0))

	// Token score (normalized)
	tokenScore := math.Log1p(post.TotalTokensReceived)

	// Engagement velocity score
	velocityScore := post.EngagementVelocity

	// Weighted formula
	score := (tokenScore * 0.5) + (recencyScore * 0.3) + (velocityScore * 0.2)

	// Queue level multiplier
	queueMultipliers := map[int]float64{
		QueueHot:    2.0,
		QueueWarm:   1.5,
		QueueCold:   1.0,
		QueueFrozen: 0.3,
	}

	multiplier, exists := queueMultipliers[post.QueueLevel]
	if !exists {
		multiplier = 1.0
	}

	return score * multiplier
}

// CalculateEngagementVelocity calculates tokens per hour
func CalculateEngagementVelocity(post Post) float64 {
	hoursSinceCreation := time.Since(post.CreatedAt).Hours()
	if hoursSinceCreation == 0 {
		return 0
	}
	return post.TotalTokensReceived / hoursSinceCreation
}
