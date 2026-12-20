// internal/jobs/queue.go
package jobs

import (
	"context"
	"fmt"
	"sync"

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
	PostID             string
	QueueLevel         int
	TotalTokens        float64
	EngagementVelocity float64
	HoursInQueue       float64
	HoursOld           float64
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
	QueueFrozen = 3 // Archive
)

// Thresholds for queue management. Ages follow the content lifecycle in DESIGN.md:
// hot for 2 days, warm until 2 weeks, cold until 8 weeks, then archived.
const (
	PromotionThreshold = 2.0     // Tokens per hour to promote
	HotQueueMaxHours   = 48      // Max hours in hot queue
	WarmQueueMaxHours  = 12 * 24 // Max hours in warm queue
	ColdQueueMaxHours  = 42 * 24 // Max hours in cold queue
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
			COALESCE((
				SELECT SUM(t.tokens_spent) FROM token_transactions t
				WHERE t.target_type = 'post' AND t.target_id = posts.post_id
					AND t.unliked_at IS NULL AND t.created_at > NOW() - INTERVAL '24 hours'
			), 0) / 24, -- tokens per hour over the last day
			EXTRACT(EPOCH FROM NOW() - queue_entered_at)::float8 / 3600,
			EXTRACT(EPOCH FROM NOW() - created_at)::float8 / 3600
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
			&p.HoursInQueue,
			&p.HoursOld,
		); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}

	return posts, rows.Err()
}

// updatePostQueue refreshes a post's score and moves it between queues
func (s *QueueService) updatePostQueue(ctx context.Context, post PostInQueue) (string, error) {
	if err := s.updateVisibilityScore(ctx, post); err != nil {
		return "", err
	}

	switch post.QueueLevel {
	case QueueHot:
		if post.HoursInQueue > HotQueueMaxHours && post.EngagementVelocity <= PromotionThreshold {
			return s.demotePost(ctx, post.PostID, QueueWarm)
		}
	case QueueWarm:
		if post.EngagementVelocity > PromotionThreshold {
			return s.promotePost(ctx, post.PostID, QueueHot)
		}
		if post.HoursInQueue > WarmQueueMaxHours {
			return s.demotePost(ctx, post.PostID, QueueCold)
		}
	case QueueCold:
		if post.EngagementVelocity > PromotionThreshold*0.5 {
			return s.promotePost(ctx, post.PostID, QueueWarm)
		}
		if post.HoursInQueue > ColdQueueMaxHours {
			return s.archivePost(ctx, post.PostID)
		}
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
func (s *QueueService) updateVisibilityScore(ctx context.Context, post PostInQueue) error {
	// Recency decays with age
	recency := 1.0 / (1.0 + (post.HoursOld / 24.0))

	// Visibility score formula: weighted combination
	visibilityScore := (post.TotalTokens * 0.5) + (recency * 0.3) + (post.EngagementVelocity * 0.2)

	_, err := s.db.Exec(ctx, `
		UPDATE posts
		SET visibility_score = $1, engagement_velocity = $2, updated_at = NOW()
		WHERE post_id = $3
	`, visibilityScore, post.EngagementVelocity, post.PostID)
	if err != nil {
		return fmt.Errorf("failed to update visibility score: %w", err)
	}
	return nil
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
