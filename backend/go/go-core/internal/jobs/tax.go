// internal/jobs/tax.go
package jobs

import (
	"context"
	"fmt"
	"math"
	"sync"

	"kudos/go-core/internal/config"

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

type TaxBracket struct {
	Name       string
	MinBalance float64
	MaxBalance float64
	Rate       float64
}

func NewTaxService(db *pgxpool.Pool, cfg *config.Config) *TaxService {
	return &TaxService{
		db:     db,
		config: cfg,
	}
}

// Tax brackets (progressive taxation)
var taxBrackets = []TaxBracket{
	{"Exempt", 0, 200, 0.0},          // 0% under 200
	{"Low", 200, 500, 0.05},          // 5% for 200-500
	{"Medium", 500, 1000, 0.10},      // 10% for 500-1000
	{"High", 1000, 2000, 0.15},       // 15% for 1000-2000
	{"Ultra", 2000, 999999999, 0.20}, // 20% over 2000
}

// RunTaxCollection collects progressive taxes from all accounts
func (s *TaxService) RunTaxCollection(ctx context.Context) (*TaxStats, error) {
	stats := &TaxStats{
		Errors: make([]error, 0),
	}

	// Get all taxable accounts (balance > 200)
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

// getTaxableAccounts retrieves accounts with balance > 200
func (s *TaxService) getTaxableAccounts(ctx context.Context) ([]TaxableAccount, error) {
	query := `
		SELECT account_id, token_balance
		FROM accounts
		WHERE token_balance >= 200
		ORDER BY token_balance DESC
	`

	rows, err := s.db.Query(ctx, query)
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

	taxAmount := taxFor(account.TokenBalance)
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

// taxFor taxes only the slice of the balance inside each bracket, so earning
// more never leaves an account poorer. Rounded down to the 2 decimals stored in
// the database, or chk_tax_math rejects the record.
func taxFor(balance float64) float64 {
	tax := 0.0
	for _, b := range taxBrackets {
		if balance > b.MinBalance {
			tax += (math.Min(balance, b.MaxBalance) - b.MinBalance) * b.Rate
		}
	}
	return floorCents(tax)
}

// floorCents rounds down to 2 decimals; the epsilon absorbs float error (0.29*100 = 28.99...).
func floorCents(v float64) float64 {
	return math.Floor(v*100+1e-6) / 100
}

// getTaxBracket determines which tax bracket an account falls into
func (s *TaxService) getTaxBracket(balance float64) TaxBracket {
	for _, bracket := range taxBrackets {
		if balance >= bracket.MinBalance && balance < bracket.MaxBalance {
			return bracket
		}
	}
	// Default to ultra bracket
	return taxBrackets[len(taxBrackets)-1]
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
