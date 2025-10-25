// internal/feed/personalization.go
package feed

import (
	"context"
	"fmt"
	"log"
)

// PersonalizationEngine generates personalized feeds
type PersonalizationEngine struct {
	repo *Repository
}

func NewPersonalizationEngine(repo *Repository) *PersonalizationEngine {
	return &PersonalizationEngine{repo: repo}
}

// ============================================================================
// GENERATE PERSONALIZED FEED
// ============================================================================

func (p *PersonalizationEngine) GeneratePersonalizedFeed(
	ctx context.Context,
	accountID string,
	limit, offset int,
	preferences *UserPreference,
) ([]FeedPost, error) {

	// 50% personalized recommendations, 50% global hot content
	personalizedLimit := limit / 2
	globalLimit := limit - personalizedLimit

	// Get personalized posts (collaborative filtering)
	personalizedPosts, err := p.repo.GetPersonalizedPosts(ctx, accountID, personalizedLimit, offset/2)
	if err != nil {
		log.Printf("Failed to get personalized posts: %v", err)
		// Fall back to global feed if personalization fails
		personalizedPosts = []FeedPost{}
	}

	// Get global hot posts
	globalPosts, err := p.repo.GetPostsByQueue(ctx, int(QueueHot), globalLimit, offset/2)
	if err != nil {
		return nil, fmt.Errorf("failed to get global posts: %w", err)
	}

	// Merge results
	merged := p.mergePosts(personalizedPosts, globalPosts)

	// Apply user preferences if provided
	if preferences != nil {
		merged = p.applyPreferences(merged, preferences)
	}

	// Sort by visibility score
	sortByVisibilityScore(merged)

	return merged, nil
}

// ============================================================================
// MERGE POSTS (Remove duplicates, interleave)
// ============================================================================

func (p *PersonalizationEngine) mergePosts(personalized, global []FeedPost) []FeedPost {
	seen := make(map[string]bool)
	merged := make([]FeedPost, 0, len(personalized)+len(global))

	// Add personalized posts first
	for _, post := range personalized {
		if !seen[post.PostID] {
			merged = append(merged, post)
			seen[post.PostID] = true
		}
	}

	// Add global posts (skip duplicates)
	for _, post := range global {
		if !seen[post.PostID] {
			merged = append(merged, post)
			seen[post.PostID] = true
		}
	}

	return merged
}

// ============================================================================
// APPLY USER PREFERENCES
// ============================================================================

func (p *PersonalizationEngine) applyPreferences(posts []FeedPost, pref *UserPreference) []FeedPost {
	filtered := make([]FeedPost, 0, len(posts))

	for _, post := range posts {
		// Filter by min tokens
		if pref.MinTokens != nil && post.TotalTokensReceived < *pref.MinTokens {
			continue
		}

		// Filter by max queue level
		if pref.MaxQueueLevel != nil && post.QueueLevel > *pref.MaxQueueLevel {
			continue
		}

		// Filter blocked users (if implemented)
		if p.isBlockedUser(post.AccountID, pref.BlockedUsers) {
			continue
		}

		filtered = append(filtered, post)
	}

	return filtered
}

// ============================================================================
// CHECK BLOCKED USER
// ============================================================================

func (p *PersonalizationEngine) isBlockedUser(accountID string, blockedUsers []string) bool {
	for _, blocked := range blockedUsers {
		if accountID == blocked {
			return true
		}
	}
	return false
}

// ============================================================================
// GET USER SPENDING PATTERN (For future improvements)
// ============================================================================

func (p *PersonalizationEngine) GetUserSpendingPattern(ctx context.Context, accountID string) (map[string]float64, error) {
	// Get user's spending history
	query := `
		SELECT 
			pg.username,
			SUM(tt.tokens_spent) as total_spent
		FROM token_transactions tt
		JOIN posts p ON tt.target_id = p.post_id
		JOIN pages pg ON p.page_id = pg.page_id
		WHERE tt.spender_account_id = $1
			AND tt.target_type = 'post'
			AND tt.unliked_at IS NULL
		GROUP BY pg.username
		ORDER BY total_spent DESC
		LIMIT 50
	`

	rows, err := p.repo.db.Query(ctx, query, accountID)
	if err != nil {
		return nil, fmt.Errorf("failed to get spending pattern: %w", err)
	}
	defer rows.Close()

	pattern := make(map[string]float64)
	for rows.Next() {
		var username string
		var totalSpent float64

		if err := rows.Scan(&username, &totalSpent); err != nil {
			return nil, fmt.Errorf("failed to scan pattern: %w", err)
		}

		pattern[username] = totalSpent
	}

	return pattern, rows.Err()
}

// ============================================================================
// FIND SIMILAR USERS (Collaborative Filtering)
// ============================================================================

func (p *PersonalizationEngine) FindSimilarUsers(ctx context.Context, accountID string, limit int) ([]string, error) {
	// Find users who spent on similar posts
	query := `
		WITH user_posts AS (
			-- Posts the current user spent on
			SELECT DISTINCT target_id
			FROM token_transactions
			WHERE spender_account_id = $1
				AND target_type = 'post'
				AND unliked_at IS NULL
		),
		similar_users AS (
			-- Users who also spent on those posts
			SELECT 
				tt.spender_account_id,
				COUNT(DISTINCT tt.target_id) as common_posts
			FROM token_transactions tt
			WHERE tt.target_id IN (SELECT target_id FROM user_posts)
				AND tt.spender_account_id != $1
				AND tt.target_type = 'post'
				AND tt.unliked_at IS NULL
			GROUP BY tt.spender_account_id
			HAVING COUNT(DISTINCT tt.target_id) >= 3
			ORDER BY common_posts DESC
			LIMIT $2
		)
		SELECT spender_account_id
		FROM similar_users
	`

	rows, err := p.repo.db.Query(ctx, query, accountID, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to find similar users: %w", err)
	}
	defer rows.Close()

	var users []string
	for rows.Next() {
		var userID string
		if err := rows.Scan(&userID); err != nil {
			return nil, fmt.Errorf("failed to scan user: %w", err)
		}
		users = append(users, userID)
	}

	return users, rows.Err()
}

// ============================================================================
// GET RECOMMENDED POSTS FROM SIMILAR USERS
// ============================================================================

func (p *PersonalizationEngine) GetRecommendedPosts(
	ctx context.Context,
	accountID string,
	similarUsers []string,
	limit int,
) ([]string, error) {

	if len(similarUsers) == 0 {
		return []string{}, nil
	}

	// Posts liked by similar users that current user hasn't seen
	query := `
		WITH similar_user_posts AS (
			SELECT DISTINCT target_id
			FROM token_transactions
			WHERE spender_account_id = ANY($1)
				AND target_type = 'post'
				AND unliked_at IS NULL
		),
		user_seen_posts AS (
			SELECT DISTINCT target_id
			FROM token_transactions
			WHERE spender_account_id = $2
				AND target_type = 'post'
				AND unliked_at IS NULL
		)
		SELECT target_id
		FROM similar_user_posts
		WHERE target_id NOT IN (SELECT target_id FROM user_seen_posts)
		LIMIT $3
	`

	rows, err := p.repo.db.Query(ctx, query, similarUsers, accountID, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get recommended posts: %w", err)
	}
	defer rows.Close()

	var postIDs []string
	for rows.Next() {
		var postID string
		if err := rows.Scan(&postID); err != nil {
			return nil, fmt.Errorf("failed to scan post ID: %w", err)
		}
		postIDs = append(postIDs, postID)
	}

	return postIDs, rows.Err()
}

// ============================================================================
// HELPER: SORT BY VISIBILITY SCORE
// ============================================================================

func sortByVisibilityScore(posts []FeedPost) {
	// Simple bubble sort (fine for small arrays)
	// For production, use sort.Slice with custom comparator
	n := len(posts)
	for i := 0; i < n-1; i++ {
		for j := 0; j < n-i-1; j++ {
			if posts[j].VisibilityScore < posts[j+1].VisibilityScore {
				posts[j], posts[j+1] = posts[j+1], posts[j]
			}
		}
	}
}
