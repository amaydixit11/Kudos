// internal/feed/mlfq.go
package feed

import (
	"context"
	"fmt"
	"log"
	"time"
)

// MLFQManager handles queue level transitions
type MLFQManager struct {
	repo *Repository
}

func NewMLFQManager(repo *Repository) *MLFQManager {
	return &MLFQManager{repo: repo}
}

// ============================================================================
// UPDATE SINGLE POST QUEUE
// ============================================================================

func (m *MLFQManager) UpdatePostQueue(ctx context.Context, postID string) (int, int, error) {
	post, err := m.repo.GetPostForQueueUpdate(ctx, postID)
	if err != nil {
		return 0, 0, fmt.Errorf("failed to get post: %w", err)
	}

	oldLevel := post.QueueLevel
	newLevel := m.determineQueueLevel(post)

	if oldLevel != newLevel {
		reason := m.getTransitionReason(post, oldLevel, newLevel)
		err = m.repo.UpdatePostQueueLevel(ctx, postID, newLevel, reason)
		if err != nil {
			return oldLevel, oldLevel, fmt.Errorf("failed to update queue: %w", err)
		}

		log.Printf("Post %s: Queue %d → %d (%s)", postID, oldLevel, newLevel, reason)
		return oldLevel, newLevel, nil
	}

	return oldLevel, oldLevel, nil
}

// ============================================================================
// DETERMINE QUEUE LEVEL
// ============================================================================

func (m *MLFQManager) determineQueueLevel(post *FeedPost) int {
	hoursInQueue := time.Since(post.QueueEnteredAt).Hours()
	hoursSinceCreation := time.Since(post.CreatedAt).Hours()

	var hoursSinceLastToken float64
	if post.LastTokenReceivedAt != nil {
		hoursSinceLastToken = time.Since(*post.LastTokenReceivedAt).Hours()
	} else {
		hoursSinceLastToken = hoursSinceCreation
	}

	velocity := post.EngagementVelocity
	currentLevel := post.QueueLevel

	// Archive if too old or no tokens
	if post.TotalTokensReceived < 1.0 && hoursSinceCreation > 48 {
		return int(QueueFrozen)
	}

	switch currentLevel {
	case int(QueueHot):
		return m.evaluateHotQueue(hoursInQueue, velocity, hoursSinceLastToken)

	case int(QueueWarm):
		return m.evaluateWarmQueue(hoursInQueue, velocity, hoursSinceLastToken)

	case int(QueueCold):
		return m.evaluateColdQueue(hoursInQueue, velocity, hoursSinceLastToken)

	case int(QueueFrozen):
		// Frozen posts don't get promoted automatically
		return int(QueueFrozen)

	default:
		return int(QueueHot)
	}
}

// ============================================================================
// QUEUE EVALUATION FUNCTIONS
// ============================================================================

func (m *MLFQManager) evaluateHotQueue(hoursInQueue, velocity, hoursSinceLastToken float64) int {
	// Promote: N/A (already top queue)

	// Stay in hot queue if:
	// - Less than 48 hours AND has recent engagement
	if hoursInQueue < HotQueueMaxHours && velocity >= DemotionThreshold {
		return int(QueueHot)
	}

	// Demote to warm if:
	// - Been in hot for 48+ hours OR velocity dropped
	if hoursInQueue >= HotQueueMaxHours || velocity < DemotionThreshold {
		return int(QueueWarm)
	}

	return int(QueueHot)
}

func (m *MLFQManager) evaluateWarmQueue(hoursInQueue, velocity, hoursSinceLastToken float64) int {
	// Promote back to hot if velocity spikes
	if velocity >= PromotionThreshold {
		return int(QueueHot)
	}

	// Stay in warm queue if:
	// - Less than 14 days AND has some engagement
	if hoursInQueue < WarmQueueMaxHours && velocity >= DemotionThreshold/2 {
		return int(QueueWarm)
	}

	// Demote to cold if:
	// - Been in warm for 14+ days OR no recent tokens (24h)
	if hoursInQueue >= WarmQueueMaxHours || hoursSinceLastToken > 24 {
		return int(QueueCold)
	}

	return int(QueueWarm)
}

func (m *MLFQManager) evaluateColdQueue(hoursInQueue, velocity, hoursSinceLastToken float64) int {
	// Promote to warm if velocity picks up
	if velocity >= PromotionThreshold*0.5 {
		return int(QueueWarm)
	}

	// Stay in cold queue if not too old
	if hoursInQueue < ColdQueueMaxHours && velocity >= DemotionThreshold/4 {
		return int(QueueCold)
	}

	// Archive if:
	// - Been in cold for 8+ weeks OR no tokens in 7 days
	if hoursInQueue >= ColdQueueMaxHours || hoursSinceLastToken > 168 {
		return int(QueueFrozen)
	}

	return int(QueueCold)
}

// ============================================================================
// GET TRANSITION REASON
// ============================================================================

func (m *MLFQManager) getTransitionReason(post *FeedPost, oldLevel, newLevel int) string {
	if newLevel < oldLevel {
		// Promotion
		if post.EngagementVelocity >= PromotionThreshold {
			return fmt.Sprintf("velocity spike: %.2f tokens/hour", post.EngagementVelocity)
		}
		return "engagement increased"
	} else {
		// Demotion
		hoursInQueue := time.Since(post.QueueEnteredAt).Hours()

		if hoursInQueue >= HotQueueMaxHours && oldLevel == int(QueueHot) {
			return "exceeded hot queue time limit"
		}
		if hoursInQueue >= WarmQueueMaxHours && oldLevel == int(QueueWarm) {
			return "exceeded warm queue time limit"
		}
		if hoursInQueue >= ColdQueueMaxHours && oldLevel == int(QueueCold) {
			return "exceeded cold queue time limit"
		}
		if post.EngagementVelocity < DemotionThreshold {
			return fmt.Sprintf("low velocity: %.2f tokens/hour", post.EngagementVelocity)
		}

		var hoursSinceLastToken float64
		if post.LastTokenReceivedAt != nil {
			hoursSinceLastToken = time.Since(*post.LastTokenReceivedAt).Hours()
		}

		if hoursSinceLastToken > 24 {
			return "no recent engagement"
		}

		return "natural decay"
	}
}

// ============================================================================
// BULK QUEUE UPDATE (Called by jobs service)
// ============================================================================

func (m *MLFQManager) BulkUpdateQueues(ctx context.Context) error {
	posts, err := m.repo.GetActivePostsForQueueUpdate(ctx)
	if err != nil {
		return fmt.Errorf("failed to get active posts: %w", err)
	}

	log.Printf("Updating queues for %d posts", len(posts))

	promoted := 0
	demoted := 0
	unchanged := 0

	for _, post := range posts {
		oldLevel, newLevel, err := m.UpdatePostQueue(ctx, post.PostID)
		if err != nil {
			log.Printf("Error updating post %s: %v", post.PostID, err)
			continue
		}

		if newLevel < oldLevel {
			promoted++
		} else if newLevel > oldLevel {
			demoted++
		} else {
			unchanged++
		}
	}

	log.Printf("Queue update complete: %d promoted, %d demoted, %d unchanged",
		promoted, demoted, unchanged)

	return nil
}

// ============================================================================
// CALCULATE ENGAGEMENT VELOCITY
// ============================================================================

func (m *MLFQManager) CalculateEngagementVelocity(ctx context.Context, postID string) (float64, error) {
	// Get token transactions in last 24 hours
	query := `
		SELECT COALESCE(SUM(tokens_spent), 0) as recent_tokens
		FROM token_transactions
		WHERE target_type = 'post'
			AND target_id = $1
			AND created_at >= NOW() - INTERVAL '24 hours'
			AND unliked_at IS NULL
	`

	var recentTokens float64
	err := m.repo.db.QueryRow(ctx, query, postID).Scan(&recentTokens)
	if err != nil {
		return 0, fmt.Errorf("failed to calculate velocity: %w", err)
	}

	// Tokens per hour
	velocity := recentTokens / 24.0

	// Update in database
	err = m.repo.UpdateEngagementVelocity(ctx, postID, velocity)
	if err != nil {
		return velocity, fmt.Errorf("failed to update velocity: %w", err)
	}

	return velocity, nil
}

// ============================================================================
// RECALCULATE VELOCITIES (Called periodically)
// ============================================================================

func (m *MLFQManager) RecalculateAllVelocities(ctx context.Context) error {
	posts, err := m.repo.GetActivePostsForQueueUpdate(ctx)
	if err != nil {
		return fmt.Errorf("failed to get posts: %w", err)
	}

	log.Printf("Recalculating velocities for %d posts", len(posts))

	for _, post := range posts {
		_, err := m.CalculateEngagementVelocity(ctx, post.PostID)
		if err != nil {
			log.Printf("Error calculating velocity for post %s: %v", post.PostID, err)
			continue
		}
	}

	log.Printf("Velocity recalculation complete")
	return nil
}
