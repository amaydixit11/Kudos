// internal/feed/repository.go
package feed

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// ============================================================================
// GET POSTS BY QUEUE LEVEL
// ============================================================================

func (r *Repository) GetPostsByQueue(ctx context.Context, queueLevel int, limit, offset int) ([]FeedPost, error) {
	query := `
		SELECT 
			p.post_id,
			p.page_id,
			p.account_id,
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.queue_entered_at,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at,
			p.last_token_received_at
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		WHERE p.deleted_at IS NULL
			AND p.queue_level = $1
		ORDER BY p.visibility_score DESC, p.created_at DESC
		LIMIT $2 OFFSET $3
	`

	rows, err := r.db.Query(ctx, query, queueLevel, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to query posts by queue: %w", err)
	}
	defer rows.Close()

	var posts []FeedPost
	for rows.Next() {
		var post FeedPost
		err := rows.Scan(
			&post.PostID,
			&post.PageID,
			&post.AccountID,
			&post.Username,
			&post.DisplayName,
			&post.AvatarURL,
			&post.Content,
			&post.TotalTokensReceived,
			&post.UniqueSpendersCount,
			&post.CommentsCount,
			&post.ViewsCount,
			&post.QueueLevel,
			&post.QueueEnteredAt,
			&post.VisibilityScore,
			&post.EngagementVelocity,
			&post.CreatedAt,
			&post.UpdatedAt,
			&post.LastTokenReceivedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan post: %w", err)
		}
		posts = append(posts, post)
	}

	return posts, rows.Err()
}

// ============================================================================
// COUNT POSTS BY QUEUE
// ============================================================================

func (r *Repository) CountPostsByQueue(ctx context.Context, queueLevel int) (int, error) {
	query := `
		SELECT COUNT(*)
		FROM posts
		WHERE deleted_at IS NULL AND queue_level = $1
	`

	var count int
	err := r.db.QueryRow(ctx, query, queueLevel).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("failed to count posts by queue: %w", err)
	}

	return count, nil
}

// ============================================================================
// GET ALL ACTIVE POSTS FOR QUEUE UPDATE
// ============================================================================

func (r *Repository) GetActivePostsForQueueUpdate(ctx context.Context) ([]FeedPost, error) {
	query := `
		SELECT 
			p.post_id,
			p.queue_level,
			p.queue_entered_at,
			p.engagement_velocity,
			p.total_tokens_received,
			p.last_token_received_at,
			p.created_at
		FROM posts p
		WHERE p.deleted_at IS NULL
			AND p.queue_level < 3
		ORDER BY p.queue_entered_at ASC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("failed to query active posts: %w", err)
	}
	defer rows.Close()

	var posts []FeedPost
	for rows.Next() {
		var post FeedPost
		err := rows.Scan(
			&post.PostID,
			&post.QueueLevel,
			&post.QueueEnteredAt,
			&post.EngagementVelocity,
			&post.TotalTokensReceived,
			&post.LastTokenReceivedAt,
			&post.CreatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan active post: %w", err)
		}
		posts = append(posts, post)
	}

	return posts, rows.Err()
}

// ============================================================================
// GET POSTS WITH USER SPENDING INFO
// ============================================================================

func (r *Repository) GetPostsWithUserInfo(ctx context.Context, accountID string, queueLevel int, limit, offset int) ([]FeedPost, error) {
	query := `
		SELECT 
			p.post_id,
			p.page_id,
			p.account_id,
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.queue_entered_at,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at,
			p.last_token_received_at,
			-- User-specific info
			EXISTS(
				SELECT 1 FROM token_transactions tt
				WHERE tt.target_type = 'post' 
					AND tt.target_id = p.post_id
					AND tt.spender_account_id = $1
					AND tt.unliked_at IS NULL
			) as has_spent,
			COALESCE(
				(SELECT SUM(tokens_spent) FROM token_transactions tt
				 WHERE tt.target_type = 'post'
					AND tt.target_id = p.post_id
					AND tt.spender_account_id = $1
					AND tt.unliked_at IS NULL),
				0
			) as tokens_spent_by_me
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		WHERE p.deleted_at IS NULL
			AND p.queue_level = $2
		ORDER BY p.visibility_score DESC, p.created_at DESC
		LIMIT $3 OFFSET $4
	`

	rows, err := r.db.Query(ctx, query, accountID, queueLevel, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to query posts with user info: %w", err)
	}
	defer rows.Close()

	var posts []FeedPost
	for rows.Next() {
		var post FeedPost
		var hasSpent bool
		var tokensSpent float64

		err := rows.Scan(
			&post.PostID,
			&post.PageID,
			&post.AccountID,
			&post.Username,
			&post.DisplayName,
			&post.AvatarURL,
			&post.Content,
			&post.TotalTokensReceived,
			&post.UniqueSpendersCount,
			&post.CommentsCount,
			&post.ViewsCount,
			&post.QueueLevel,
			&post.QueueEnteredAt,
			&post.VisibilityScore,
			&post.EngagementVelocity,
			&post.CreatedAt,
			&post.UpdatedAt,
			&post.LastTokenReceivedAt,
			&hasSpent,
			&tokensSpent,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan post with user info: %w", err)
		}

		post.HasSpent = &hasSpent
		post.TokensSpentByMe = &tokensSpent
		posts = append(posts, post)
	}

	return posts, rows.Err()
}

// ============================================================================
// GET TRENDING POSTS
// ============================================================================

func (r *Repository) GetTrendingPosts(ctx context.Context, timeWindow string, limit int) ([]FeedPost, error) {
	var interval string
	switch timeWindow {
	case "hour":
		interval = "1 hour"
	case "day":
		interval = "24 hours"
	case "week":
		interval = "7 days"
	default:
		interval = "24 hours"
	}

	query := fmt.Sprintf(`
		SELECT 
			p.post_id,
			p.page_id,
			p.account_id,
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.queue_entered_at,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at,
			p.last_token_received_at,
			-- Calculate recent token velocity
			COALESCE(
				(SELECT SUM(tokens_spent) 
				 FROM token_transactions tt
				 WHERE tt.target_type = 'post'
					AND tt.target_id = p.post_id
					AND tt.created_at >= NOW() - INTERVAL '%s'
					AND tt.unliked_at IS NULL),
				0
			) as recent_tokens
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		WHERE p.deleted_at IS NULL
			AND p.created_at >= NOW() - INTERVAL '%s'
		ORDER BY recent_tokens DESC, p.total_tokens_received DESC
		LIMIT $1
	`, interval, interval)

	rows, err := r.db.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to query trending posts: %w", err)
	}
	defer rows.Close()

	var posts []FeedPost
	for rows.Next() {
		var post FeedPost
		var recentTokens float64

		err := rows.Scan(
			&post.PostID,
			&post.PageID,
			&post.AccountID,
			&post.Username,
			&post.DisplayName,
			&post.AvatarURL,
			&post.Content,
			&post.TotalTokensReceived,
			&post.UniqueSpendersCount,
			&post.CommentsCount,
			&post.ViewsCount,
			&post.QueueLevel,
			&post.QueueEnteredAt,
			&post.VisibilityScore,
			&post.EngagementVelocity,
			&post.CreatedAt,
			&post.UpdatedAt,
			&post.LastTokenReceivedAt,
			&recentTokens,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan trending post: %w", err)
		}
		posts = append(posts, post)
	}

	return posts, rows.Err()
}

// ============================================================================
// GET POST FOR QUEUE UPDATE
// ============================================================================

func (r *Repository) GetPostForQueueUpdate(ctx context.Context, postID string) (*FeedPost, error) {
	query := `
		SELECT 
			p.post_id,
			p.queue_level,
			p.queue_entered_at,
			p.engagement_velocity,
			p.total_tokens_received,
			p.last_token_received_at,
			p.created_at
		FROM posts p
		WHERE p.post_id = $1 AND p.deleted_at IS NULL
	`

	var post FeedPost
	err := r.db.QueryRow(ctx, query, postID).Scan(
		&post.PostID,
		&post.QueueLevel,
		&post.QueueEnteredAt,
		&post.EngagementVelocity,
		&post.TotalTokensReceived,
		&post.LastTokenReceivedAt,
		&post.CreatedAt,
	)

	if err != nil {
		return nil, fmt.Errorf("failed to get post for queue update: %w", err)
	}

	return &post, nil
}

// ============================================================================
// UPDATE POST QUEUE LEVEL
// ============================================================================

func (r *Repository) UpdatePostQueueLevel(ctx context.Context, postID string, newLevel int, reason string) error {
	query := `
		UPDATE posts
		SET 
			queue_level = $1,
			queue_entered_at = NOW(),
			last_queue_promotion_at = CASE WHEN $1 < queue_level THEN NOW() ELSE last_queue_promotion_at END,
			last_queue_demotion_at = CASE WHEN $1 > queue_level THEN NOW() ELSE last_queue_demotion_at END,
			updated_at = NOW()
		WHERE post_id = $2
	`

	_, err := r.db.Exec(ctx, query, newLevel, postID)
	if err != nil {
		return fmt.Errorf("failed to update post queue level: %w", err)
	}

	return nil
}

// ============================================================================
// UPDATE VISIBILITY SCORE
// ============================================================================

func (r *Repository) UpdateVisibilityScore(ctx context.Context, postID string, score float64) error {
	query := `
		UPDATE posts
		SET 
			visibility_score = $1,
			updated_at = NOW()
		WHERE post_id = $2
	`

	_, err := r.db.Exec(ctx, query, score, postID)
	if err != nil {
		return fmt.Errorf("failed to update visibility score: %w", err)
	}

	return nil
}

// ============================================================================
// UPDATE ENGAGEMENT VELOCITY
// ============================================================================

func (r *Repository) UpdateEngagementVelocity(ctx context.Context, postID string, velocity float64) error {
	query := `
		UPDATE posts
		SET 
			engagement_velocity = $1,
			updated_at = NOW()
		WHERE post_id = $2
	`

	_, err := r.db.Exec(ctx, query, velocity, postID)
	if err != nil {
		return fmt.Errorf("failed to update engagement velocity: %w", err)
	}

	return nil
}

// ============================================================================
// GET PERSONALIZED POSTS (Based on spending history)
// ============================================================================

func (r *Repository) GetPersonalizedPosts(ctx context.Context, accountID string, limit, offset int) ([]FeedPost, error) {
	// Find posts liked by users with similar spending patterns
	query := `
		WITH similar_users AS (
			-- Users who spent on similar posts
			SELECT DISTINCT tt2.spender_account_id
			FROM token_transactions tt1
			JOIN token_transactions tt2 ON tt1.target_id = tt2.target_id
			WHERE tt1.spender_account_id = $1
				AND tt2.spender_account_id != $1
				AND tt1.target_type = 'post'
				AND tt2.target_type = 'post'
				AND tt1.unliked_at IS NULL
				AND tt2.unliked_at IS NULL
			LIMIT 50
		),
		recommended_posts AS (
			-- Posts they spent on that user hasn't
			SELECT DISTINCT tt.target_id as post_id
			FROM token_transactions tt
			WHERE tt.spender_account_id IN (SELECT spender_account_id FROM similar_users)
				AND tt.target_type = 'post'
				AND tt.unliked_at IS NULL
				AND tt.target_id NOT IN (
					SELECT target_id FROM token_transactions
					WHERE spender_account_id = $1
						AND target_type = 'post'
						AND unliked_at IS NULL
				)
			ORDER BY COUNT(*) DESC
		)
		SELECT 
			p.post_id,
			p.page_id,
			p.account_id,
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.queue_entered_at,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at,
			p.last_token_received_at
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		WHERE p.post_id IN (SELECT post_id FROM recommended_posts)
			AND p.deleted_at IS NULL
		ORDER BY p.visibility_score DESC
		LIMIT $2 OFFSET $3
	`

	rows, err := r.db.Query(ctx, query, accountID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to query personalized posts: %w", err)
	}
	defer rows.Close()

	var posts []FeedPost
	for rows.Next() {
		var post FeedPost
		err := rows.Scan(
			&post.PostID,
			&post.PageID,
			&post.AccountID,
			&post.Username,
			&post.DisplayName,
			&post.AvatarURL,
			&post.Content,
			&post.TotalTokensReceived,
			&post.UniqueSpendersCount,
			&post.CommentsCount,
			&post.ViewsCount,
			&post.QueueLevel,
			&post.QueueEnteredAt,
			&post.VisibilityScore,
			&post.EngagementVelocity,
			&post.CreatedAt,
			&post.UpdatedAt,
			&post.LastTokenReceivedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan personalized post: %w", err)
		}
		posts = append(posts, post)
	}

	return posts, rows.Err()
}

// ============================================================================
// GET FEED STATISTICS
// ============================================================================

func (r *Repository) GetFeedStats(ctx context.Context) (*FeedStats, error) {
	query := `
		SELECT 
			COUNT(*) as total_posts,
			COUNT(*) FILTER (WHERE queue_level = 0) as queue_0,
			COUNT(*) FILTER (WHERE queue_level = 1) as queue_1,
			COUNT(*) FILTER (WHERE queue_level = 2) as queue_2,
			COUNT(*) FILTER (WHERE queue_level = 3) as queue_3,
			AVG(visibility_score) as avg_visibility_score,
			COUNT(*) FILTER (WHERE last_queue_promotion_at >= CURRENT_DATE) as promoted_today,
			COUNT(*) FILTER (WHERE last_queue_demotion_at >= CURRENT_DATE) as demoted_today
		FROM posts
		WHERE deleted_at IS NULL
	`

	var stats FeedStats
	var queue0, queue1, queue2, queue3 int

	err := r.db.QueryRow(ctx, query).Scan(
		&stats.TotalPosts,
		&queue0,
		&queue1,
		&queue2,
		&queue3,
		&stats.AvgVisibilityScore,
		&stats.PostsPromotedToday,
		&stats.PostsDemotedToday,
	)

	if err != nil {
		return nil, fmt.Errorf("failed to get feed stats: %w", err)
	}

	stats.QueueDistribution = map[QueueLevel]int{
		QueueHot:    queue0,
		QueueWarm:   queue1,
		QueueCold:   queue2,
		QueueFrozen: queue3,
	}

	return &stats, nil
}
