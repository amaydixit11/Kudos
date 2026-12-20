// internal/jobs/stipend.go
package jobs

import (
	"context"
	"errors"
	"fmt"
	"sync"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/economy"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ErrPoolTooSmall means no stipends are paid this week.
var ErrPoolTooSmall = errors.New("insufficient government pool balance")

type StipendService struct {
	db     *pgxpool.Pool
	config *config.Config
}

type StipendStats struct {
	AccountsPaid      int
	TotalDistributed  float64
	AverageStipend    float64
	EngagementBonuses int
	NewUserBonuses    int
	Errors            []error
}

type StipendRecipient struct {
	AccountID            string
	IsActive             bool
	TokensEarnedLastWeek float64
	WeeksSinceSignup     int
}

func NewStipendService(db *pgxpool.Pool, cfg *config.Config) *StipendService {
	return &StipendService{
		db:     db,
		config: cfg,
	}
}

// RunStipendDistribution distributes universal basic income to all active accounts
func (s *StipendService) RunStipendDistribution(ctx context.Context) (*StipendStats, error) {
	stats := &StipendStats{
		Errors: make([]error, 0),
	}

	// Get government pool balance
	govPoolBalance, err := s.getGovernmentPoolBalance(ctx)
	if err != nil {
		return stats, fmt.Errorf("failed to get government pool: %w", err)
	}

	if govPoolBalance < s.config.Economy.Stipend.MinPool {
		return stats, fmt.Errorf("%w: %.2f", ErrPoolTooSmall, govPoolBalance)
	}

	// Get all eligible accounts
	recipients, err := s.getStipendRecipients(ctx)
	if err != nil {
		return stats, fmt.Errorf("failed to get recipients: %w", err)
	}

	if len(recipients) == 0 {
		return stats, nil
	}

	baseStipend, bonusScale := stipendRates(govPoolBalance, recipients, s.config.Economy.Stipend)

	// Process distributions concurrently
	const maxConcurrent = 50
	sem := make(chan struct{}, maxConcurrent)
	var wg sync.WaitGroup
	var mu sync.Mutex

	for _, recipient := range recipients {
		wg.Add(1)
		sem <- struct{}{}

		go func(rec StipendRecipient) {
			defer wg.Done()
			defer func() { <-sem }()

			stipendAmount, hasEngagement, hasNewUser, err := s.distributeToAccount(ctx, rec, baseStipend, bonusScale)

			mu.Lock()
			defer mu.Unlock()

			if err != nil {
				stats.Errors = append(stats.Errors, err)
			} else {
				stats.AccountsPaid++
				stats.TotalDistributed += stipendAmount
				if hasEngagement {
					stats.EngagementBonuses++
				}
				if hasNewUser {
					stats.NewUserBonuses++
				}
			}
		}(recipient)
	}

	wg.Wait()

	// Calculate average
	if stats.AccountsPaid > 0 {
		stats.AverageStipend = stats.TotalDistributed / float64(stats.AccountsPaid)
	}

	// Update government pool (deduct distributed amount)
	if err := s.updateGovernmentPool(ctx, -stats.TotalDistributed); err != nil {
		return stats, fmt.Errorf("failed to update government pool: %w", err)
	}

	return stats, nil
}

// bonuses returns the engagement bonus (if anything was earned last week) and the
// new user bonus, scaled to what the pool can afford. Each is rounded down to the
// 2 decimals stored in the database, or chk_stipend_sum rejects the record.
func (r StipendRecipient) bonuses(scale float64, rules economy.Stipend) (engagement, newUser float64) {
	if r.TokensEarnedLastWeek > 0 {
		engagement = floorCents(rules.EngagementBonus * scale)
	}
	if r.WeeksSinceSignup <= rules.NewUserWeeks {
		newUser = floorCents(rules.NewUserBonus * scale)
	}
	return engagement, newUser
}

// stipendRates splits the weekly payout into an equal base and a bonus scale. With a
// bonus cap, bonuses shrink together to fit their share and the base is what is left;
// without one, bonuses come on top and can overdraw the pool.
func stipendRates(pool float64, recipients []StipendRecipient, rules economy.Stipend) (base, bonusScale float64) {
	budget := pool * rules.PoolShare
	bonusScale = 1
	if rules.BonusCap != nil {
		wanted := 0.0
		for _, r := range recipients {
			engagement, newUser := r.bonuses(1, rules)
			wanted += engagement + newUser
		}
		if wanted > budget**rules.BonusCap {
			bonusScale = budget * *rules.BonusCap / wanted
		}
		budget -= wanted * bonusScale
	}
	return floorCents(max(rules.MinBase, budget/float64(len(recipients)))), bonusScale
}

// getGovernmentPoolBalance retrieves current government pool
func (s *StipendService) getGovernmentPoolBalance(ctx context.Context) (float64, error) {
	var balance float64
	query := `SELECT total_tokens_in_government_pool FROM system_state WHERE id = 1`

	err := s.db.QueryRow(ctx, query).Scan(&balance)
	return balance, err
}

// getStipendRecipients gets all accounts eligible for stipend
func (s *StipendService) getStipendRecipients(ctx context.Context) ([]StipendRecipient, error) {
	// Calculate tokens earned in last week
	query := `
		WITH weekly_earnings AS (
			SELECT 
				recipient_account_id as account_id,
				COALESCE(SUM(tokens_to_creator), 0) as earned_last_week
			FROM token_transactions
			WHERE created_at >= NOW() - INTERVAL '7 days'
				AND unliked_at IS NULL
			GROUP BY recipient_account_id
		)
		SELECT 
			a.account_id,
			CASE 
				WHEN a.last_active_at >= NOW() - INTERVAL '7 days' THEN true 
				ELSE false 
			END as is_active,
			COALESCE(we.earned_last_week, 0) as tokens_earned_last_week,
			a.weeks_since_signup
		FROM accounts a
		LEFT JOIN weekly_earnings we ON a.account_id = we.account_id
		ORDER BY a.created_at ASC
	`

	rows, err := s.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	recipients := make([]StipendRecipient, 0)
	for rows.Next() {
		var rec StipendRecipient
		if err := rows.Scan(
			&rec.AccountID,
			&rec.IsActive,
			&rec.TokensEarnedLastWeek,
			&rec.WeeksSinceSignup,
		); err != nil {
			return nil, err
		}
		recipients = append(recipients, rec)
	}

	return recipients, rows.Err()
}

// distributeToAccount calculates and distributes stipend to one account
func (s *StipendService) distributeToAccount(
	ctx context.Context,
	recipient StipendRecipient,
	baseStipend float64,
	bonusScale float64,
) (float64, bool, bool, error) {
	engagementBonus, newUserBonus := recipient.bonuses(bonusScale, s.config.Economy.Stipend)
	hasEngagement, hasNewUser := engagementBonus > 0, newUserBonus > 0
	totalStipend := baseStipend + engagementBonus + newUserBonus

	// Start transaction
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, false, false, fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// Update account balance
	updateQuery := `
		UPDATE accounts
		SET 
			token_balance = token_balance + $1,
			total_stipend_received = total_stipend_received + $1,
			last_stipend_received_at = NOW(),
			weeks_since_signup = weeks_since_signup + 1,
			updated_at = NOW()
		WHERE account_id = $2
	`

	_, err = tx.Exec(ctx, updateQuery, totalStipend, recipient.AccountID)
	if err != nil {
		return 0, false, false, fmt.Errorf("failed to update account: %w", err)
	}

	// Create stipend distribution record
	recordQuery := `
		INSERT INTO stipend_distributions (
			distribution_id, account_id, base_stipend, engagement_bonus,
			new_user_bonus, total_stipend, was_active, 
			tokens_earned_last_week, distributed_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
	`

	_, err = tx.Exec(ctx, recordQuery,
		uuid.New().String(),
		recipient.AccountID,
		baseStipend,
		engagementBonus,
		newUserBonus,
		totalStipend,
		recipient.IsActive,
		recipient.TokensEarnedLastWeek,
	)
	if err != nil {
		return 0, false, false, fmt.Errorf("failed to create stipend record: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, false, false, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return totalStipend, hasEngagement, hasNewUser, nil
}

// updateGovernmentPool updates government pool after distribution
func (s *StipendService) updateGovernmentPool(ctx context.Context, amount float64) error {
	query := `
		UPDATE system_state
		SET 
			total_tokens_in_government_pool = total_tokens_in_government_pool + $1,
			last_stipend_distribution_at = NOW(),
			updated_at = NOW()
		WHERE id = 1
	`

	_, err := s.db.Exec(ctx, query, amount)
	return err
}
