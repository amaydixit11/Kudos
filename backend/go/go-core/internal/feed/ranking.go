// internal/feed/ranking.go
package feed

import (
	"context"
	"fmt"
	"log"
	"math"
	"time"
)

// RankingEngine calculates visibility scores
type RankingEngine struct {
	repo *Repository
}

func NewRankingEngine(repo *Repository) *RankingEngine {
	return &RankingEngine{repo: repo}
}

// ============================================================================
// CALCULATE VISIBILITY SCORE
// ============================================================================

func (r *RankingEngine) CalculateVisibilityScore(post *FeedPost) float64 {
	factors := r.getRankingFactors(post)

	// Weighted formula:
	// score = (token_score * 0.5) + (recency * 0.3) + (velocity * 0.2)
	baseScore := (factors.TokenScore * TokenWeight) +
		(factors.RecencyScore * RecencyWeight) +
		(factors.VelocityScore * VelocityWeight)

	// Apply queue multiplier
	finalScore := baseScore * factors.QueueMultiplier

	return finalScore
}

// ============================================================================
// GET RANKING FACTORS
// ============================================================================

func (r *RankingEngine) getRankingFactors(post *FeedPost) RankingFactors {
	return RankingFactors{
		TokenScore:      r.calculateTokenScore(post),
		RecencyScore:    r.calculateRecencyScore(post),
		VelocityScore:   r.calculateVelocityScore(post),
		QueueMultiplier: r.getQueueMultiplier(post.QueueLevel),
	}
}

// ============================================================================
// TOKEN SCORE (Normalized)
// ============================================================================

func (r *RankingEngine) calculateTokenScore(post *FeedPost) float64 {
	// Logarithmic scale to prevent extreme values
	// log(tokens + 1) normalized to 0-100 scale

	if post.TotalTokensReceived <= 0 {
		return 0
	}

	// log10(tokens + 1) * 50
	// Examples:
	// 0 tokens   = 0
	// 1 token    = ~15
	// 10 tokens  = ~50
	// 100 tokens = ~100
	// 1000 tokens = ~150
	score := math.Log10(post.TotalTokensReceived+1) * 50

	// Cap at 200 to prevent domination
	if score > 200 {
		score = 200
	}

	return score
}

// ============================================================================
// RECENCY SCORE
// ============================================================================

func (r *RankingEngine) calculateRecencyScore(post *FeedPost) float64 {
	// Exponential decay based on age
	// Recent posts get higher scores

	hoursOld := time.Since(post.CreatedAt).Hours()

	// Decay formula: 100 * e^(-hours/48)
	// - 0 hours  = 100
	// - 24 hours = 61
	// - 48 hours = 37
	// - 72 hours = 22
	// - 1 week   = 6

	score := 100 * math.Exp(-hoursOld/48.0)

	return score
}

// ============================================================================
// VELOCITY SCORE
// ============================================================================

func (r *RankingEngine) calculateVelocityScore(post *FeedPost) float64 {
	// Tokens per hour, scaled to 0-100

	velocity := post.EngagementVelocity

	// Sigmoid-like scaling
	// 0.1 tokens/hour = ~17
	// 0.5 tokens/hour = ~50
	// 1.0 tokens/hour = ~71
	// 2.0 tokens/hour = ~88
	// 5.0 tokens/hour = ~98

	score := 100 * (1 - math.Exp(-velocity/0.7))

	return score
}

// ============================================================================
// QUEUE MULTIPLIER
// ============================================================================

func (r *RankingEngine) getQueueMultiplier(queueLevel int) float64 {
	multipliers := map[int]float64{
		int(QueueHot):    HotQueueMultiplier,    // 2.0
		int(QueueWarm):   WarmQueueMultiplier,   // 1.5
		int(QueueCold):   ColdQueueMultiplier,   // 1.0
		int(QueueFrozen): FrozenQueueMultiplier, // 0.3
	}

	if mult, ok := multipliers[queueLevel]; ok {
		return mult
	}

	return 1.0
}

// ============================================================================
// UPDATE POST VISIBILITY SCORE
// ============================================================================

func (r *RankingEngine) UpdatePostVisibilityScore(ctx context.Context, postID string) error {
	post, err := r.repo.GetPostForQueueUpdate(ctx, postID)
	if err != nil {
		return fmt.Errorf("failed to get post: %w", err)
	}

	score := r.CalculateVisibilityScore(post)

	err = r.repo.UpdateVisibilityScore(ctx, postID, score)
	if err != nil {
		return fmt.Errorf("failed to update score: %w", err)
	}

	log.Printf("Post %s: visibility score updated to %.2f", postID, score)
	return nil
}

// ============================================================================
// BULK SCORE UPDATE
// ============================================================================

func (r *RankingEngine) RecalculateAllVisibilityScores(ctx context.Context) error {
	posts, err := r.repo.GetActivePostsForQueueUpdate(ctx)
	if err != nil {
		return fmt.Errorf("failed to get posts: %w", err)
	}

	log.Printf("Recalculating visibility scores for %d posts", len(posts))

	for _, post := range posts {
		score := r.CalculateVisibilityScore(&post)

		err := r.repo.UpdateVisibilityScore(ctx, post.PostID, score)
		if err != nil {
			log.Printf("Error updating score for post %s: %v", post.PostID, err)
			continue
		}
	}

	log.Printf("Visibility score recalculation complete")
	return nil
}

// ============================================================================
// GET DETAILED RANKING BREAKDOWN (For debugging/analytics)
// ============================================================================

func (r *RankingEngine) GetRankingBreakdown(post *FeedPost) map[string]interface{} {
	factors := r.getRankingFactors(post)

	baseScore := (factors.TokenScore * TokenWeight) +
		(factors.RecencyScore * RecencyWeight) +
		(factors.VelocityScore * VelocityWeight)

	finalScore := baseScore * factors.QueueMultiplier

	return map[string]interface{}{
		"post_id": post.PostID,
		"factors": map[string]float64{
			"token_score":      factors.TokenScore,
			"recency_score":    factors.RecencyScore,
			"velocity_score":   factors.VelocityScore,
			"queue_multiplier": factors.QueueMultiplier,
		},
		"weights": map[string]float64{
			"token_weight":    TokenWeight,
			"recency_weight":  RecencyWeight,
			"velocity_weight": VelocityWeight,
		},
		"scores": map[string]float64{
			"base_score":  baseScore,
			"final_score": finalScore,
		},
		"contributions": map[string]float64{
			"from_tokens":   factors.TokenScore * TokenWeight,
			"from_recency":  factors.RecencyScore * RecencyWeight,
			"from_velocity": factors.VelocityScore * VelocityWeight,
		},
	}
}
