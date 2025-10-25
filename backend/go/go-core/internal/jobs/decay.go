// internal/jobs/decay.go
package jobs

import (
	"context"
	"fmt"
	"sync"
	"time"

	"kudos/go-core/internal/config"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type DecayService struct {
	db     *pgxpool.Pool
	config *config.Config
}

type DecayStats struct {
	PostsProcessed     int
	TotalTokensDecayed float64
	PostsArchived      int
	Errors             []error
}

type PostForDecay struct {
	PostID              string
	TotalTokens         float64
	LastDecayAppliedAt  time.Time
	LastTokenReceivedAt *time.Time
	DecayRate           float64
	QueueLevel          int
}

func NewDecayService(db *pgxpool.Pool, cfg *config.Config) *DecayService {
	return &DecayService{
		db:     db,
		config: cfg,
	}
}

// RunDecay applies token decay to all eligible posts
func (s *DecayService) RunDecay(ctx context.Context) (*DecayStats, error) {
	stats := &DecayStats{
		Errors: make([]error, 0),
	}

	// Get all posts eligible for decay
	posts, err := s.getDecayablePosts(ctx)
	if err != nil {
		return stats, fmt.Errorf("failed to get decayable posts: %w", err)
	}

	if len(posts) == 0 {
		return stats, nil
	}

	// Process posts concurrently with semaphore
	const maxConcurrent = 50
	sem := make(chan struct{}, maxConcurrent)
	var wg sync.WaitGroup
	var mu sync.Mutex

	for _, post := range posts {
		wg.Add(1)
		sem <- struct{}{} // Acquire semaphore

		go func(p PostForDecay) {
			defer wg.Done()
			defer func() { <-sem }() // Release semaphore

			tokensDecayed, shouldArchive, err := s.applyDecayToPost(ctx, p)

			mu.Lock()
			defer mu.Unlock()

			if err != nil {
				stats.Errors = append(stats.Errors, err)
			} else {
				stats.PostsProcessed++
				stats.TotalTokensDecayed += tokensDecayed
				if shouldArchive {
					stats.PostsArchived++
				}
			}
		}(post)
	}

	wg.Wait()

	// Update system state
	if err := s.updateSystemState(ctx, stats.TotalTokensDecayed); err != nil {
		return stats, fmt.Errorf("failed to update system state: %w", err)
	}

	return stats, nil
}

// getDecayablePosts retrieves posts that need decay applied
func (s *DecayService) getDecayablePosts(ctx context.Context) ([]PostForDecay, error) {
	query := `
		SELECT 
			post_id,
			total_tokens_received,
			last_decay_applied_at,
			last_token_received_at,
			decay_rate,
			queue_level
		FROM posts
		WHERE deleted_at IS NULL
			AND total_tokens_received > 0
			AND (
				-- Apply decay if 7+ days since last token
				last_token_received_at IS NULL 
				OR last_token_received_at < NOW() - INTERVAL '7 days'
			)
		ORDER BY total_tokens_received DESC
	`

	rows, err := s.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	posts := make([]PostForDecay, 0)
	for rows.Next() {
		var p PostForDecay
		if err := rows.Scan(
			&p.PostID,
			&p.TotalTokens,
			&p.LastDecayAppliedAt,
			&p.LastTokenReceivedAt,
			&p.DecayRate,
			&p.QueueLevel,
		); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}

	return posts, rows.Err()
}

// applyDecayToPost applies decay to a single post
func (s *DecayService) applyDecayToPost(ctx context.Context, post PostForDecay) (float64, bool, error) {
	// Calculate days since last token
	var daysSinceLastToken int
	if post.LastTokenReceivedAt != nil {
		daysSinceLastToken = int(time.Since(*post.LastTokenReceivedAt).Hours() / 24)
	} else {
		daysSinceLastToken = int(time.Since(post.LastDecayAppliedAt).Hours() / 24)
	}

	// Only decay if 7+ days
	if daysSinceLastToken < 7 {
		return 0, false, nil
	}

	// Calculate decay amount (2% weekly by default)
	decayAmount := post.TotalTokens * post.DecayRate
	if decayAmount < 0.01 {
		decayAmount = 0.01 // Minimum decay
	}

	newTokenBalance := post.TotalTokens - decayAmount
	if newTokenBalance < 0 {
		newTokenBalance = 0
	}

	// Check if post should be archived (< 1 token)
	shouldArchive := newTokenBalance < 1.0

	// Start transaction
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, false, fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// Update post
	updateQuery := `
		UPDATE posts
		SET 
			total_tokens_received = $1,
			tokens_lost_to_decay = tokens_lost_to_decay + $2,
			last_decay_applied_at = NOW(),
			queue_level = CASE WHEN $3 THEN 3 ELSE queue_level END,
			updated_at = NOW()
		WHERE post_id = $4
	`

	_, err = tx.Exec(ctx, updateQuery, newTokenBalance, decayAmount, shouldArchive, post.PostID)
	if err != nil {
		return 0, false, fmt.Errorf("failed to update post: %w", err)
	}

	// Create decay event
	eventQuery := `
		INSERT INTO decay_events (
			event_id, post_id, balance_before, decay_rate, 
			tokens_decayed, balance_after, applied_at
		) VALUES ($1, $2, $3, $4, $5, $6, NOW())
	`

	_, err = tx.Exec(ctx, eventQuery,
		uuid.New().String(),
		post.PostID,
		post.TotalTokens,
		post.DecayRate,
		decayAmount,
		newTokenBalance,
	)
	if err != nil {
		return 0, false, fmt.Errorf("failed to create decay event: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, false, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return decayAmount, shouldArchive, nil
}

// updateSystemState updates global token supply after decay
func (s *DecayService) updateSystemState(ctx context.Context, tokensDecayed float64) error {
	query := `
		UPDATE system_state
		SET 
			total_tokens_in_circulation = total_tokens_in_circulation - $1,
			total_tokens_burned = total_tokens_burned + $1,
			last_decay_run_at = NOW(),
			updated_at = NOW()
		WHERE id = 1
	`

	_, err := s.db.Exec(ctx, query, tokensDecayed)
	return err
}
