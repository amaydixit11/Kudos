// internal/feed/service.go
package feed

import (
	"context"
	"fmt"
	"log"
	"time"

	"kudos/go-core/internal/config"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Service handles all feed operations
type Service struct {
	repo         *Repository
	mlfq         *MLFQManager
	ranking      *RankingEngine
	personalizer *PersonalizationEngine
	cache        *Cache
	config       *config.Config
}

func NewService(db *pgxpool.Pool, cfg *config.Config, cache *Cache) *Service {
	repo := NewRepository(db)

	return &Service{
		repo:         repo,
		mlfq:         NewMLFQManager(repo),
		ranking:      NewRankingEngine(repo),
		personalizer: NewPersonalizationEngine(repo),
		cache:        cache,
		config:       cfg,
	}
}

// ============================================================================
// FEED GENERATION
// ============================================================================

func (s *Service) GenerateGlobalFeed(ctx context.Context, req *FeedRequest) (*FeedResponse, error) {
	// Try cache first
	cacheKey := fmt.Sprintf("feed:global:%d:%d:%v", req.Limit, req.Offset, req.QueueLevels)
	if cached := s.cache.Get(cacheKey); cached != nil {
		log.Printf("Cache hit: %s", cacheKey)
		return cached.(*FeedResponse), nil
	}

	// Determine queue mix
	hotLimit := int(float64(req.Limit) * s.config.FeedConfig.HotQueuePercentage)
	warmLimit := req.Limit - hotLimit

	// Fetch posts from hot and warm queues
	var posts []FeedPost
	var err error

	if len(req.QueueLevels) > 0 {
		// Custom queue levels specified
		posts, err = s.fetchFromCustomQueues(ctx, req)
	} else {
		// Default: 70% hot, 30% warm
		posts, err = s.fetchMixedFeed(ctx, hotLimit, warmLimit, req.Offset)
	}

	if err != nil {
		return nil, fmt.Errorf("failed to fetch feed: %w", err)
	}

	// Calculate queue distribution
	dist := s.calculateQueueDistribution(posts)

	// Add user-specific data if authenticated
	if req.AccountID != "" {
		posts = s.addUserSpendingInfo(ctx, posts, req.AccountID)
	}

	response := &FeedResponse{
		Posts: posts,
		Pagination: Pagination{
			Total:   s.repo.CountTotalActivePosts(ctx),
			Limit:   req.Limit,
			Offset:  req.Offset,
			HasMore: len(posts) == req.Limit,
		},
		QueueDistribution: dist,
	}

	// Cache for 5 minutes
	s.cache.Set(cacheKey, response, 5*time.Minute)

	return response, nil
}

func (s *Service) GeneratePersonalizedFeed(ctx context.Context, req *PersonalizedFeedRequest) (*FeedResponse, error) {
	// Try cache first
	cacheKey := fmt.Sprintf("feed:personal:%s:%d:%d", req.AccountID, req.Limit, req.Offset)
	if cached := s.cache.Get(cacheKey); cached != nil {
		return cached.(*FeedResponse), nil
	}

	// Generate personalized feed
	posts, err := s.personalizer.GeneratePersonalizedFeed(
		ctx,
		req.AccountID,
		req.Limit,
		req.Offset,
		req.Preferences,
	)

	if err != nil {
		return nil, fmt.Errorf("failed to generate personalized feed: %w", err)
	}

	response := &FeedResponse{
		Posts: posts,
		Pagination: Pagination{
			Total:   len(posts),
			Limit:   req.Limit,
			Offset:  req.Offset,
			HasMore: len(posts) == req.Limit,
		},
	}

	// Cache for 3 minutes (shorter TTL for personalized)
	s.cache.Set(cacheKey, response, 3*time.Minute)

	return response, nil
}

func (s *Service) GetTrendingPosts(ctx context.Context, req *TrendingPostsRequest) (*FeedResponse, error) {
	cacheKey := fmt.Sprintf("feed:trending:%s:%d", req.TimeWindow, req.Limit)
	if cached := s.cache.Get(cacheKey); cached != nil {
		return cached.(*FeedResponse), nil
	}

	posts, err := s.repo.GetTrendingPosts(ctx, req.TimeWindow, req.Limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get trending posts: %w", err)
	}

	response := &FeedResponse{
		Posts: posts,
		Pagination: Pagination{
			Total:   len(posts),
			Limit:   req.Limit,
			Offset:  0,
			HasMore: false,
		},
	}

	// Cache trending for 10 minutes
	s.cache.Set(cacheKey, response, 10*time.Minute)

	return response, nil
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

func (s *Service) fetchMixedFeed(ctx context.Context, hotLimit, warmLimit, offset int) ([]FeedPost, error) {
	hotOffset := offset * hotLimit / (hotLimit + warmLimit)
	warmOffset := offset - hotOffset

	hotPosts, err := s.repo.GetPostsByQueue(ctx, int(QueueHot), hotLimit, hotOffset)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch hot posts: %w", err)
	}

	warmPosts, err := s.repo.GetPostsByQueue(ctx, int(QueueWarm), warmLimit, warmOffset)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch warm posts: %w", err)
	}

	// Merge and sort by visibility score
	merged := append(hotPosts, warmPosts...)
	sortByVisibilityScore(merged)

	return merged, nil
}

func (s *Service) fetchFromCustomQueues(ctx context.Context, req *FeedRequest) ([]FeedPost, error) {
	var allPosts []FeedPost

	limitPerQueue := req.Limit / len(req.QueueLevels)

	for _, queueLevel := range req.QueueLevels {
		posts, err := s.repo.GetPostsByQueue(ctx, queueLevel, limitPerQueue, req.Offset)
		if err != nil {
			log.Printf("Failed to fetch from queue %d: %v", queueLevel, err)
			continue
		}
		allPosts = append(allPosts, posts...)
	}

	sortByVisibilityScore(allPosts)

	if len(allPosts) > req.Limit {
		allPosts = allPosts[:req.Limit]
	}

	return allPosts, nil
}

func (s *Service) addUserSpendingInfo(ctx context.Context, posts []FeedPost, accountID string) []FeedPost {
	// Add has_spent and tokens_spent_by_me info
	for i := range posts {
		spent, amount := s.repo.GetUserSpendingOnPost(ctx, accountID, posts[i].PostID)
		posts[i].HasSpent = &spent
		if spent {
			posts[i].TokensSpentByMe = &amount
		}
	}
	return posts
}

func (s *Service) calculateQueueDistribution(posts []FeedPost) *QueueDistribution {
	dist := &QueueDistribution{}

	for _, post := range posts {
		switch post.QueueLevel {
		case int(QueueHot):
			dist.Queue0++
		case int(QueueWarm):
			dist.Queue1++
		case int(QueueCold):
			dist.Queue2++
		}
	}

	return dist
}

// ============================================================================
// BACKGROUND JOBS
// ============================================================================

func (s *Service) RunPeriodicScoreUpdate(ctx context.Context) {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			log.Println("🔄 Recalculating visibility scores...")
			if err := s.ranking.RecalculateAllVisibilityScores(ctx); err != nil {
				log.Printf("❌ Score update failed: %v", err)
			} else {
				log.Println("✅ Visibility scores updated")
			}
		case <-ctx.Done():
			return
		}
	}
}

func (s *Service) RunPeriodicVelocityUpdate(ctx context.Context) {
	ticker := time.NewTicker(10 * time.Minute)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			log.Println("🔄 Recalculating engagement velocities...")
			if err := s.mlfq.RecalculateAllVelocities(ctx); err != nil {
				log.Printf("❌ Velocity update failed: %v", err)
			} else {
				log.Println("✅ Velocities updated")
			}
		case <-ctx.Done():
			return
		}
	}
}

func (s *Service) RunCacheCleaner(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			s.cache.Clear()
			log.Println("🧹 Cache cleared")
		case <-ctx.Done():
			return
		}
	}
}

// ============================================================================
// QUEUE MANAGEMENT (Called by jobs service)
// ============================================================================

func (s *Service) UpdateAllQueues(ctx context.Context) error {
	return s.mlfq.BulkUpdateQueues(ctx)
}

func (s *Service) UpdatePostQueue(ctx context.Context, postID string) error {
	_, _, err := s.mlfq.UpdatePostQueue(ctx, postID)
	return err
}

func (s *Service) GetFeedStats(ctx context.Context) (*FeedStats, error) {
	return s.repo.GetFeedStats(ctx)
}
