// internal/jobs/queue.go
package jobs

import (
	"context"
	"fmt"
	"sync"
	"time"

	"kudos/go-core/internal/config"

	"github.com/jackc/pgx/v5/pgxpool"
)

type QueueService struct {
	db     *pgxpool.Pool
	config *config.Config
}

type QueueStats struct {
	PostsPromoted int
	PostsDemoted  int
	PostsArchived int
	Errors        []error
}

type PostInQueue struct {
	PostID              string
	QueueLevel          int
	TotalTokens         float64
	EngagementVelocity  float64
	QueueEnteredAt      time.Time
	LastTokenReceivedAt *time.Time
	CreatedAt           time.Time
}

func NewQueueService(db *pgxpool.Pool, cfg *config.Config) *QueueService {
	return &QueueService{
		db:     db,
		config: cfg,
	}
}

// Queue levels
const (
	QueueHot    = 0 // New posts, highest visibility
	QueueWarm   = 1 // Active posts
	QueueCold   = 2 // Declining posts
	QueueFrozen = 3 // Archive (< 1 token)
)

// Thresholds for queue management
const (
	PromotionThreshold = 2.0 // Tokens per hour to promote
	DemotionThreshold  = 0.1 // Tokens per hour to demote
	HotQueueMaxHours   = 24  // Max hours in hot queue
	WarmQueueMaxHours  = 72  // Max hours in warm queue
	ColdQueueMaxHours  = 168 // Max hours in cold queue (1 week)
)

// UpdateQueues manages post queue levels (MLFQ)
func (s *QueueService) UpdateQueues(ctx context.Context) (*QueueStats, error) {
	stats := &QueueStats{
		Errors: make([]error, 0),
	}

	// Get all active posts
	posts, err := s.getActivePosts(ctx)
	if err != nil {
		return stats, fmt.Errorf("failed to get active posts: %w", err)
	}

	if len(posts) == 0 {
		return stats, nil
	}

	// Process posts concurrently
	const maxConcurrent = 100
	sem := make(chan struct{}, maxConcurrent)
	var wg sync.WaitGroup
	var mu sync.Mutex

	for _, post := range posts {
		wg.Add(1)
		sem <- struct{}{}

		go func(p PostInQueue) {
			defer wg.Done()
			defer func() { <-sem }()

			action, err := s.updatePostQueue(ctx, p)

			mu.Lock()
			defer mu.Unlock()

			if err != nil {
				stats.Errors = append(stats.Errors, err)
			} else {
				switch action {
				case "promoted":
					stats.PostsPromoted++
				case "demoted":
					stats.PostsDemoted++
				case "archived":
					stats.PostsArchived++
				}
			}
		}(post)
	}

	wg.Wait()

	// Update system state
	if err := s.updateSystemState(ctx); err != nil {
		return stats, fmt.Errorf("failed to update system state: %w", err)
	}

	return stats, nil
}

// getActivePosts retrieves all non-archived posts
func (s *QueueService) getActivePosts(ctx context.Context) ([]PostInQueue, error) {
	query := `
		SELECT 
			post_id,
			queue_level,
			total_tokens_received,
			engagement_velocity,
			queue_entered_at,
			last_token_received_at,
			created_at
		FROM posts
		WHERE deleted_at IS NULL
			AND queue_level < 3
		ORDER BY queue_level ASC, created_at DESC
	`

	rows, err := s.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	posts := make([]PostInQueue, 0)
	for rows.Next() {
		var p PostInQueue
		if err := rows.Scan(
			&p.PostID,
			&p.QueueLevel,
			&p.TotalTokens,
			&p.EngagementVelocity,
			&p.QueueEnteredAt,
			&p.LastTokenReceivedAt,
			&p.CreatedAt,
		); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}

	return posts, rows.Err()
}

// updatePostQueue determines and applies queue transitions for a post
func (s *QueueService) updatePostQueue(ctx context.Context, post PostInQueue) (string, error) {
	hoursInQueue := time.Since(post.QueueEnteredAt).Hours()
	hoursSinceLastToken := 999.0
	if post.LastTokenReceivedAt != nil {
		hoursSinceLastToken = time.Since(*post.LastTokenReceivedAt).Hours()
	}

	// Archive if tokens < 1
	if post.TotalTokens < 1.0 {
		return s.archivePost(ctx, post.PostID)
	}

	// Determine action based on current queue level
	switch post.QueueLevel {
	case QueueHot:
		return s.processHotQueue(ctx, post, hoursInQueue, post.EngagementVelocity)
	case QueueWarm:
		return s.processWarmQueue(ctx, post, hoursInQueue, hoursSinceLastToken)
	case QueueCold:
		return s.processColdQueue(ctx, post, hoursInQueue, hoursSinceLastToken)
	default:
		return "none", nil
	}
}

// processHotQueue handles posts in Queue 0
func (s *QueueService) processHotQueue(ctx context.Context, post PostInQueue, hoursInQueue, velocity float64) (string, error) {
	// Promote if engagement is exceptional
	if velocity > PromotionThreshold*2 {
		// Already in top queue, update visibility score
		return s.updateVisibilityScore(ctx, post.PostID, velocity)
	}

	// Demote to warm if:
	// 1. Been in hot queue > 24 hours, OR
	// 2. Engagement velocity drops below threshold
	if hoursInQueue > HotQueueMaxHours || velocity < DemotionThreshold {
		return s.demotePost(ctx, post.PostID, QueueWarm)
	}

	// Stay in hot queue, update visibility
	return s.updateVisibilityScore(ctx, post.PostID, velocity)
}

// processWarmQueue handles posts in Queue 1
func (s *QueueService) processWarmQueue(ctx context.Context, post PostInQueue, hoursInQueue, hoursSinceLastToken float64) (string, error) {
	// Promote back to hot if engagement picks up
	if post.EngagementVelocity > PromotionThreshold {
		return s.promotePost(ctx, post.PostID, QueueHot)
	}

	// Demote to cold if:
	// 1. Been in warm queue > 72 hours, OR
	// 2. No tokens received in last 24 hours
	if hoursInQueue > WarmQueueMaxHours || hoursSinceLastToken > 24 {
		return s.demotePost(ctx, post.PostID, QueueCold)
	}

	return "none", nil
}

// processColdQueue handles posts in Queue 2
func (s *QueueService) processColdQueue(ctx context.Context, post PostInQueue, hoursInQueue, hoursSinceLastToken float64) (string, error) {
	// Promote to warm if engagement returns
	if post.EngagementVelocity > PromotionThreshold*0.5 {
		return s.promotePost(ctx, post.PostID, QueueWarm)
	}

	// Archive if:
	// 1. Been in cold queue > 1 week, OR
	// 2. No tokens in 7 days
	if hoursInQueue > ColdQueueMaxHours || hoursSinceLastToken > 168 {
		return s.archivePost(ctx, post.PostID)
	}

	return "none", nil
}

// promotePost moves a post to a higher queue
func (s *QueueService) promotePost(ctx context.Context, postID string, newLevel int) (string, error) {
	query := `
		UPDATE posts
		SET 
			queue_level = $1,
			queue_entered_at = NOW(),
			last_queue_promotion_at = NOW(),
			updated_at = NOW()
		WHERE post_id = $2
	`

	_, err := s.db.Exec(ctx, query, newLevel, postID)
	if err != nil {
		return "", fmt.Errorf("failed to promote post: %w", err)
	}

	return "promoted", nil
}

// demotePost moves a post to a lower queue
func (s *QueueService) demotePost(ctx context.Context, postID string, newLevel int) (string, error) {
	query := `
		UPDATE posts
		SET 
			queue_level = $1,
			queue_entered_at = NOW(),
			last_queue_demotion_at = NOW(),
			updated_at = NOW()
		WHERE post_id = $2
	`

	_, err := s.db.Exec(ctx, query, newLevel, postID)
	if err != nil {
		return "", fmt.Errorf("failed to demote post: %w", err)
	}

	return "demoted", nil
}

// archivePost moves a post to frozen queue (archive)
func (s *QueueService) archivePost(ctx context.Context, postID string) (string, error) {
	query := `
		UPDATE posts
		SET 
			queue_level = 3,
			queue_entered_at = NOW(),
			updated_at = NOW()
		WHERE post_id = $1
	`

	_, err := s.db.Exec(ctx, query, postID)
	if err != nil {
		return "", fmt.Errorf("failed to archive post: %w", err)
	}

	return "archived", nil
}

// updateVisibilityScore recalculates visibility score for a post
func (s *QueueService) updateVisibilityScore(ctx context.Context, postID string, velocity float64) (string, error) {
	// Get post data for score calculation
	var totalTokens, recency float64
	var createdAt time.Time

	query := `
		SELECT total_tokens_received, created_at
		FROM posts
		WHERE post_id = $1
	`

	err := s.db.QueryRow(ctx, query, postID).Scan(&totalTokens, &createdAt)
	if err != nil {
		return "", err
	}

	// Calculate recency score (decays with age)
	hoursSinceCreation := time.Since(createdAt).Hours()
	recency = 1.0 / (1.0 + (hoursSinceCreation / 24.0))

	// Visibility score formula: weighted combination
	visibilityScore := (totalTokens * 0.5) + (recency * 0.3) + (velocity * 0.2)

	// Update score
	updateQuery := `
		UPDATE posts
		SET 
			visibility_score = $1,
			engagement_velocity = $2,
			updated_at = NOW()
		WHERE post_id = $3
	`

	_, err = s.db.Exec(ctx, updateQuery, visibilityScore, velocity, postID)
	if err != nil {
		return "", fmt.Errorf("failed to update visibility score: %w", err)
	}

	return "none", nil
}

// updateSystemState updates last queue update time
func (s *QueueService) updateSystemState(ctx context.Context) error {
	query := `
		UPDATE system_state
		SET 
			last_queue_update_at = NOW(),
			updated_at = NOW()
		WHERE id = 1
	`

	_, err := s.db.Exec(ctx, query)
	return err
}
