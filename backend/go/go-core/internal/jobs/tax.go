// internal/jobs/tax.go
package jobs

import (
	"context"
	"fmt"
	"math"
	"sync"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/economy"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type TaxService struct {
	db     *pgxpool.Pool
	config *config.Config
}

type TaxStats struct {
	AccountsTaxed    int
	TotalCollected   float64
	ToGovernmentPool float64
	Errors           []error
}

type TaxableAccount struct {
	AccountID    string
	TokenBalance float64
}

func NewTaxService(db *pgxpool.Pool, cfg *config.Config) *TaxService {
	return &TaxService{
		db:     db,
		config: cfg,
	}
}

// RunTaxCollection collects progressive taxes from all accounts
func (s *TaxService) RunTaxCollection(ctx context.Context) (*TaxStats, error) {
	stats := &TaxStats{
		Errors: make([]error, 0),
	}

	// Get all taxable accounts
	accounts, err := s.getTaxableAccounts(ctx)
	if err != nil {
		return stats, fmt.Errorf("failed to get taxable accounts: %w", err)
	}

	if len(accounts) == 0 {
		return stats, nil
	}

	// Process accounts concurrently
	const maxConcurrent = 50
	sem := make(chan struct{}, maxConcurrent)
	var wg sync.WaitGroup
	var mu sync.Mutex

	for _, account := range accounts {
		wg.Add(1)
		sem <- struct{}{}

		go func(acc TaxableAccount) {
			defer wg.Done()
			defer func() { <-sem }()

			tokensCollected, err := s.collectTaxFromAccount(ctx, acc)

			mu.Lock()
			defer mu.Unlock()

			if err != nil {
				stats.Errors = append(stats.Errors, err)
			} else {
				stats.AccountsTaxed++
				stats.TotalCollected += tokensCollected
			}
		}(account)
	}

	wg.Wait()

	// Update government pool
	stats.ToGovernmentPool = stats.TotalCollected
	if err := s.updateGovernmentPool(ctx, stats.TotalCollected); err != nil {
		return stats, fmt.Errorf("failed to update government pool: %w", err)
	}

	return stats, nil
}

// getTaxableAccounts retrieves accounts that reach the first taxed bracket
func (s *TaxService) getTaxableAccounts(ctx context.Context) ([]TaxableAccount, error) {
	threshold := math.Inf(1)
	for _, b := range s.config.Economy.Tax.Brackets {
		if b.Rate > 0 {
			threshold = b.Above
			break
		}
	}
	if math.IsInf(threshold, 1) {
		return nil, nil // this economy has no tax
	}

	query := `
		SELECT account_id, token_balance
		FROM accounts
		WHERE token_balance >= $1
		ORDER BY token_balance DESC
	`

	rows, err := s.db.Query(ctx, query, threshold)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	accounts := make([]TaxableAccount, 0)
	for rows.Next() {
		var acc TaxableAccount
		if err := rows.Scan(&acc.AccountID, &acc.TokenBalance); err != nil {
			return nil, err
		}
		accounts = append(accounts, acc)
	}

	return accounts, rows.Err()
}

// collectTaxFromAccount applies progressive tax to a single account
func (s *TaxService) collectTaxFromAccount(ctx context.Context, account TaxableAccount) (float64, error) {
	// Top bracket reached, kept on the tax record
	bracket := s.getTaxBracket(account.TokenBalance)

	taxAmount := s.taxFor(account.TokenBalance)
	if taxAmount < 0.01 {
		return 0, nil // Skip tiny amounts
	}

	newBalance := account.TokenBalance - taxAmount

	// Start transaction
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// Update account balance
	updateQuery := `
		UPDATE accounts
		SET 
			token_balance = $1,
			total_tax_paid = total_tax_paid + $2,
			last_tax_collected_at = NOW(),
			updated_at = NOW()
		WHERE account_id = $3
	`

	_, err = tx.Exec(ctx, updateQuery, newBalance, taxAmount, account.AccountID)
	if err != nil {
		return 0, fmt.Errorf("failed to update account: %w", err)
	}

	// Create tax collection record
	recordQuery := `
		INSERT INTO tax_collections (
			collection_id, account_id, balance_before, tax_bracket,
			tax_rate, tokens_taxed, balance_after, collected_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
	`

	_, err = tx.Exec(ctx, recordQuery,
		uuid.New().String(),
		account.AccountID,
		account.TokenBalance,
		bracket.Name,
		bracket.Rate,
		taxAmount,
		newBalance,
	)
	if err != nil {
		return 0, fmt.Errorf("failed to create tax record: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return taxAmount, nil
}

// taxFor returns the weekly tax on a balance. Marginal mode taxes only the slice
// inside each bracket, so earning more never leaves an account poorer. Rounded down
// to the 2 decimals stored in the database, or chk_tax_math rejects the record.
func (s *TaxService) taxFor(balance float64) float64 {
	rules := s.config.Economy.Tax
	if rules.Mode == "whole_balance" {
		return floorCents(balance * s.getTaxBracket(balance).Rate)
	}
	tax := 0.0
	for i, b := range rules.Brackets {
		top := balance
		if i+1 < len(rules.Brackets) {
			top = math.Min(balance, rules.Brackets[i+1].Above)
		}
		if top > b.Above {
			tax += (top - b.Above) * b.Rate
		}
	}
	return floorCents(tax)
}

// floorCents rounds down to 2 decimals; the epsilon absorbs float error (0.29*100 = 28.99...).
func floorCents(v float64) float64 {
	return math.Floor(v*100+1e-6) / 100
}

// getTaxBracket returns the highest bracket the balance reaches
func (s *TaxService) getTaxBracket(balance float64) economy.Bracket {
	brackets := s.config.Economy.Tax.Brackets
	bracket := brackets[0]
	for _, b := range brackets[1:] {
		if balance >= b.Above {
			bracket = b
		}
	}
	return bracket
}

// updateGovernmentPool adds collected taxes to government pool
func (s *TaxService) updateGovernmentPool(ctx context.Context, amount float64) error {
	query := `
		UPDATE system_state
		SET 
			total_tokens_in_government_pool = total_tokens_in_government_pool + $1,
			last_tax_collection_at = NOW(),
			updated_at = NOW()
		WHERE id = 1
	`

	_, err := s.db.Exec(ctx, query, amount)
	return err
}
