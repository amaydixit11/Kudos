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

// GetPostsByQueue retrieves posts from specific queue levels
func (r *Repository) GetPostsByQueue(ctx context.Context, queueLevels []int, limit, offset int, sortBy string, accountID *string) ([]Post, error) {
	orderClause := "p.visibility_score DESC, p.created_at DESC"
	if sortBy == "created_at" {
		orderClause = "p.created_at DESC"
	} else if sortBy == "tokens" {
		orderClause = "p.total_tokens_received DESC"
	}

	query := fmt.Sprintf(`
		SELECT 
			p.post_id,
			p.page_id,
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at,
			CASE WHEN tt.transaction_id IS NOT NULL THEN true ELSE false END as has_spent,
			COALESCE(tt.tokens_spent, 0) as tokens_spent_by_me
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		LEFT JOIN LATERAL (
			SELECT transaction_id, tokens_spent
			FROM token_transactions
			WHERE spender_account_id = $4
				AND target_type = 'post'
				AND target_id = p.post_id
				AND unliked_at IS NULL
			LIMIT 1
		) tt ON true
		WHERE p.deleted_at IS NULL
			AND p.queue_level = ANY($1)
		ORDER BY %s
		LIMIT $2 OFFSET $3
	`, orderClause)

	rows, err := r.db.Query(ctx, query, queueLevels, limit, offset, accountID)
	if err != nil {
		return nil, fmt.Errorf("failed to get posts by queue: %w", err)
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		var hasSpent bool
		var tokensSpent float64

		err := rows.Scan(
			&p.PostID,
			&p.PageID,
			&p.Username,
			&p.DisplayName,
			&p.AvatarURL,
			&p.Content,
			&p.TotalTokensReceived,
			&p.UniqueSpendersCount,
			&p.CommentsCount,
			&p.ViewsCount,
			&p.QueueLevel,
			&p.VisibilityScore,
			&p.EngagementVelocity,
			&p.CreatedAt,
			&p.UpdatedAt,
			&hasSpent,
			&tokensSpent,
		)
		if err != nil {
			return nil, err
		}

		if accountID != nil {
			p.HasSpent = &hasSpent
			if hasSpent {
				p.TokensSpentByMe = &tokensSpent
			}
		}

		posts = append(posts, p)
	}

	return posts, rows.Err()
}

// CountPostsByQueue counts posts in specific queue levels
func (r *Repository) CountPostsByQueue(ctx context.Context, queueLevels []int) (int, error) {
	var count int
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(*)
		FROM posts
		WHERE deleted_at IS NULL
			AND queue_level = ANY($1)
	`, queueLevels).Scan(&count)

	return count, err
}

// GetQueueDistribution returns post counts per queue
func (r *Repository) GetQueueDistribution(ctx context.Context) (*QueueDistribution, error) {
	var dist QueueDistribution
	err := r.db.QueryRow(ctx, `
		SELECT 
			COUNT(*) FILTER (WHERE queue_level = 0) as queue_0,
			COUNT(*) FILTER (WHERE queue_level = 1) as queue_1,
			COUNT(*) FILTER (WHERE queue_level = 2) as queue_2
		FROM posts
		WHERE deleted_at IS NULL
	`).Scan(&dist.Queue0, &dist.Queue1, &dist.Queue2)

	return &dist, err
}

// GetTrendingPosts retrieves posts with high engagement velocity
func (r *Repository) GetTrendingPosts(ctx context.Context, timeWindow string, limit int) ([]Post, error) {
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
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		WHERE p.deleted_at IS NULL
			AND p.created_at > NOW() - INTERVAL '%s'
			AND p.queue_level IN (0, 1)
		ORDER BY p.engagement_velocity DESC, p.total_tokens_received DESC
		LIMIT $1
	`, interval)

	rows, err := r.db.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get trending posts: %w", err)
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		err := rows.Scan(
			&p.PostID,
			&p.PageID,
			&p.Username,
			&p.DisplayName,
			&p.AvatarURL,
			&p.Content,
			&p.TotalTokensReceived,
			&p.UniqueSpendersCount,
			&p.CommentsCount,
			&p.ViewsCount,
			&p.QueueLevel,
			&p.VisibilityScore,
			&p.EngagementVelocity,
			&p.CreatedAt,
			&p.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}

	return posts, rows.Err()
}

// GetUserSpendingPattern retrieves user's spending behavior
func (r *Repository) GetUserSpendingPattern(ctx context.Context, accountID string) (*UserSpendingPattern, error) {
	pattern := &UserSpendingPattern{
		AccountID: accountID,
	}

	// Get posts user spent on and total spent
	rows, err := r.db.Query(ctx, `
		SELECT 
			target_id,
			tokens_spent
		FROM token_transactions
		WHERE spender_account_id = $1
			AND target_type = 'post'
			AND unliked_at IS NULL
		ORDER BY created_at DESC
		LIMIT 50
	`, accountID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var totalSpent float64
	for rows.Next() {
		var postID string
		var spent float64
		if err := rows.Scan(&postID, &spent); err != nil {
			return nil, err
		}
		pattern.PostsSpentOn = append(pattern.PostsSpentOn, postID)
		totalSpent += spent
	}

	pattern.TotalSpent = totalSpent
	if len(pattern.PostsSpentOn) > 0 {
		pattern.AverageAmount = totalSpent / float64(len(pattern.PostsSpentOn))
	}

	return pattern, nil
}

// GetSimilarUsers finds users with similar spending patterns
func (r *Repository) GetSimilarUsers(ctx context.Context, accountID string, limit int) ([]string, error) {
	// Find users who spent on similar posts
	rows, err := r.db.Query(ctx, `
		WITH my_posts AS (
			SELECT DISTINCT target_id
			FROM token_transactions
			WHERE spender_account_id = $1
				AND target_type = 'post'
				AND unliked_at IS NULL
			LIMIT 20
		)
		SELECT DISTINCT tt.spender_account_id, COUNT(*) as overlap
		FROM token_transactions tt
		WHERE tt.target_id IN (SELECT target_id FROM my_posts)
			AND tt.spender_account_id != $1
			AND tt.target_type = 'post'
			AND tt.unliked_at IS NULL
		GROUP BY tt.spender_account_id
		ORDER BY overlap DESC
		LIMIT $2
	`, accountID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var similarUsers []string
	for rows.Next() {
		var userID string
		var overlap int
		if err := rows.Scan(&userID, &overlap); err != nil {
			return nil, err
		}
		similarUsers = append(similarUsers, userID)
	}

	return similarUsers, nil
}

// GetPostsLikedBySimilarUsers gets posts that similar users spent on
func (r *Repository) GetPostsLikedBySimilarUsers(ctx context.Context, similarUsers []string, accountID string, limit int) ([]Post, error) {
	if len(similarUsers) == 0 {
		return []Post{}, nil
	}

	query := `
		SELECT DISTINCT
			p.post_id,
			p.page_id,
			pg.username,
			pg.display_name,
			pg.avatar_url,
			p.content,
			p.total_tokens_received,
			p.unique_spenders_count,
			p.comments_count,
			p.views_count,
			p.queue_level,
			p.visibility_score,
			p.engagement_velocity,
			p.created_at,
			p.updated_at
		FROM posts p
		JOIN pages pg ON p.page_id = pg.page_id
		JOIN token_transactions tt ON tt.target_id = p.post_id
		WHERE tt.spender_account_id = ANY($1)
			AND tt.target_type = 'post'
			AND tt.unliked_at IS NULL
			AND p.deleted_at IS NULL
			AND p.queue_level IN (0, 1, 2)
			AND NOT EXISTS (
				SELECT 1 FROM token_transactions tt2
				WHERE tt2.spender_account_id = $2
					AND tt2.target_id = p.post_id
					AND tt2.target_type = 'post'
			)
		ORDER BY p.visibility_score DESC
		LIMIT $3
	`

	rows, err := r.db.Query(ctx, query, similarUsers, accountID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		err := rows.Scan(
			&p.PostID,
			&p.PageID,
			&p.Username,
			&p.DisplayName,
			&p.AvatarURL,
			&p.Content,
			&p.TotalTokensReceived,
			&p.UniqueSpendersCount,
			&p.CommentsCount,
			&p.ViewsCount,
			&p.QueueLevel,
			&p.VisibilityScore,
			&p.EngagementVelocity,
			&p.CreatedAt,
			&p.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}

	return posts, rows.Err()
}
