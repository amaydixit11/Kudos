package token

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// GetAccountBalanceNoTx retrieves account balance without requiring a transaction
// Use this for read-only operations that don't need row locking
func (r *Repository) GetAccountBalanceNoTx(ctx context.Context, accountID string) (float64, error) {
	var balance float64
	err := r.db.QueryRow(ctx, `
		SELECT token_balance 
		FROM accounts 
		WHERE account_id = $1
	`, accountID).Scan(&balance)

	if err != nil {
		return 0, fmt.Errorf("failed to get account balance: %w", err)
	}
	return balance, nil
}

// GetAccountBalance retrieves account balance with row lock
func (r *Repository) GetAccountBalance(ctx context.Context, tx pgx.Tx, accountID string) (float64, error) {
	var balance float64
	err := tx.QueryRow(ctx, `
		SELECT token_balance 
		FROM accounts 
		WHERE account_id = $1 
		FOR UPDATE
	`, accountID).Scan(&balance)

	if err != nil {
		return 0, fmt.Errorf("failed to get account balance: %w", err)
	}
	return balance, nil
}

// UpdateAccountBalance updates account balance
func (r *Repository) UpdateAccountBalance(ctx context.Context, tx pgx.Tx, accountID string, newBalance float64) error {
	_, err := tx.Exec(ctx, `
		UPDATE accounts 
		SET token_balance = $1, updated_at = NOW() 
		WHERE account_id = $2
	`, newBalance, accountID)

	if err != nil {
		return fmt.Errorf("failed to update account balance: %w", err)
	}
	return nil
}

// UpdateAccountStats updates lifetime token stats
func (r *Repository) UpdateAccountStats(ctx context.Context, tx pgx.Tx, accountID string, spent, earned float64) error {
	_, err := tx.Exec(ctx, `
		UPDATE accounts 
		SET 
			tokens_spent_lifetime = tokens_spent_lifetime + $1,
			tokens_earned_lifetime = tokens_earned_lifetime + $2,
			last_active_at = NOW(),
			updated_at = NOW()
		WHERE account_id = $3
	`, spent, earned, accountID)
	if err != nil || earned == 0 {
		return err
	}

	_, err = tx.Exec(ctx, `
		UPDATE pages SET total_tokens_earned = total_tokens_earned + $1 WHERE account_id = $2 AND is_primary
	`, earned, accountID)
	return err
}

// AddToGovernmentPool adjusts the shared pool (negative amount reverses a spend).
// Call it last in a transaction: every spend locks this one row until commit.
func (r *Repository) AddToGovernmentPool(ctx context.Context, tx pgx.Tx, amount float64) error {
	tag, err := tx.Exec(ctx, `
		UPDATE system_state
		SET
			total_tokens_in_government_pool = total_tokens_in_government_pool + $1,
			updated_at = NOW()
		WHERE id = 1
	`, amount)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("system_state row is missing")
	}
	return nil
}

// GetContentCreator gets the creator of a post or comment
func (r *Repository) GetContentCreator(ctx context.Context, targetType, targetID string) (accountID, pageID string, err error) {
	var query string

	if targetType == "post" {
		query = "SELECT account_id, page_id FROM posts WHERE post_id = $1 AND deleted_at IS NULL"
	} else if targetType == "comment" {
		query = "SELECT account_id, page_id FROM comments WHERE comment_id = $1 AND deleted_at IS NULL"
	} else {
		return "", "", fmt.Errorf("invalid target type: %s", targetType)
	}

	err = r.db.QueryRow(ctx, query, targetID).Scan(&accountID, &pageID)
	if err != nil {
		return "", "", fmt.Errorf("failed to get content creator: %w", err)
	}

	return accountID, pageID, nil
}

// CreateTransaction creates a token transaction record
func (r *Repository) CreateTransaction(ctx context.Context, tx pgx.Tx, trans *Transaction, spenderPageID, recipientPageID *string) error {
	trans.ID = uuid.New().String()
	trans.CreatedAt = time.Now()

	_, err := tx.Exec(ctx, `
		INSERT INTO token_transactions (
			transaction_id, spender_account_id, spender_page_id,
			target_type, target_id,
			tokens_spent, tokens_to_creator, tokens_to_government, tokens_burned,
			recipient_account_id, recipient_page_id,
			can_unlike_until, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
	`,
		trans.ID, trans.SpenderAccountID, spenderPageID,
		trans.TargetType, trans.TargetID,
		trans.TokensSpent, trans.TokensToCreator, trans.TokensToGovernment, trans.TokensBurned,
		trans.RecipientAccountID, recipientPageID,
		trans.CanUnlikeUntil, trans.CreatedAt,
	)

	if err != nil {
		return fmt.Errorf("failed to create transaction: %w", err)
	}

	return nil
}

// UpdateContentTokens updates token and spender counts on post/comment.
// Amount is negative for an unlike; one account can spend on a target only once.
func (r *Repository) UpdateContentTokens(ctx context.Context, tx pgx.Tx, targetType, targetID string, amount float64) error {
	var query string

	if targetType == "post" {
		query = `
			UPDATE posts 
			SET 
				total_tokens_received = total_tokens_received + $1,
				unique_spenders_count = unique_spenders_count + SIGN($1::numeric)::int,
				last_token_received_at = NOW(),
				updated_at = NOW()
			WHERE post_id = $2
		`
	} else {
		query = `
			UPDATE comments 
			SET 
				total_tokens_received = total_tokens_received + $1,
				unique_spenders_count = unique_spenders_count + SIGN($1::numeric)::int,
				updated_at = NOW()
			WHERE comment_id = $2
		`
	}

	_, err := tx.Exec(ctx, query, amount, targetID)
	return err
}

// CheckDuplicateTransaction checks if user already spent on this content
func (r *Repository) CheckDuplicateTransaction(ctx context.Context, accountID, targetID string) (bool, error) {
	var exists bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM token_transactions 
			WHERE spender_account_id = $1 
			AND target_id = $2 
			AND unliked_at IS NULL
		)
	`, accountID, targetID).Scan(&exists)

	return exists, err
}

// GetTransaction retrieves a transaction by ID
func (r *Repository) GetTransaction(ctx context.Context, tx pgx.Tx, transactionID string) (*Transaction, error) {
	var trans Transaction
	err := tx.QueryRow(ctx, `
		SELECT 
			transaction_id, spender_account_id, target_type, target_id,
			tokens_spent, tokens_to_creator, tokens_to_government, tokens_burned,
			recipient_account_id, can_unlike_until, unliked_at, created_at
		FROM token_transactions
		WHERE transaction_id = $1
		FOR UPDATE
	`, transactionID).Scan(
		&trans.ID, &trans.SpenderAccountID, &trans.TargetType, &trans.TargetID,
		&trans.TokensSpent, &trans.TokensToCreator, &trans.TokensToGovernment, &trans.TokensBurned,
		&trans.RecipientAccountID, &trans.CanUnlikeUntil, &trans.UnlikedAt, &trans.CreatedAt,
	)

	if err != nil {
		return nil, fmt.Errorf("failed to get transaction: %w", err)
	}

	return &trans, nil
}

// MarkTransactionUnliked marks a transaction as unliked
func (r *Repository) MarkTransactionUnliked(ctx context.Context, tx pgx.Tx, transactionID string) error {
	_, err := tx.Exec(ctx, `
		UPDATE token_transactions 
		SET unliked_at = NOW() 
		WHERE transaction_id = $1
	`, transactionID)

	return err
}

// GetDailyCommentsFree gets remaining free comments for today
func (r *Repository) GetDailyCommentsFree(ctx context.Context, accountID string) (int, error) {
	var remaining int
	var resetDate time.Time

	err := r.db.QueryRow(ctx, `
		SELECT daily_comments_free_remaining, daily_comments_reset_at
		FROM accounts
		WHERE account_id = $1
	`, accountID).Scan(&remaining, &resetDate)

	if err != nil {
		return 0, err
	}

	// Check if reset date is today
	today := time.Now().UTC().Truncate(24 * time.Hour)
	if resetDate.Before(today) {
		// Reset counter
		_, err := r.db.Exec(ctx, `
			UPDATE accounts
			SET daily_comments_free_remaining = 2,
				daily_comments_reset_at = $1
			WHERE account_id = $2
		`, today, accountID)

		if err != nil {
			return 0, err
		}

		return 2, nil
	}

	return remaining, nil
}

// DecrementFreeComments decrements the free comment counter
func (r *Repository) DecrementFreeComments(ctx context.Context, tx pgx.Tx, accountID string) error {
	_, err := tx.Exec(ctx, `
		UPDATE accounts
		SET daily_comments_free_remaining = daily_comments_free_remaining - 1
		WHERE account_id = $1 AND daily_comments_free_remaining > 0
	`, accountID)

	return err
}

// GetTransactionHistory retrieves transaction history
func (r *Repository) GetTransactionHistory(ctx context.Context, accountID string, limit, offset int) ([]Transaction, int, error) {
	// Get total count
	var total int
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(*) 
		FROM token_transactions 
		WHERE spender_account_id = $1
	`, accountID).Scan(&total)

	if err != nil {
		return nil, 0, err
	}

	// Get transactions
	rows, err := r.db.Query(ctx, `
		SELECT 
			transaction_id, spender_account_id, target_type, target_id,
			tokens_spent, tokens_to_creator, tokens_to_government, tokens_burned,
			recipient_account_id, can_unlike_until, unliked_at, created_at
		FROM token_transactions
		WHERE spender_account_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`, accountID, limit, offset)

	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var transactions []Transaction
	for rows.Next() {
		var trans Transaction
		err := rows.Scan(
			&trans.ID, &trans.SpenderAccountID, &trans.TargetType, &trans.TargetID,
			&trans.TokensSpent, &trans.TokensToCreator, &trans.TokensToGovernment, &trans.TokensBurned,
			&trans.RecipientAccountID, &trans.CanUnlikeUntil, &trans.UnlikedAt, &trans.CreatedAt,
		)
		if err != nil {
			return nil, 0, err
		}
		transactions = append(transactions, trans)
	}

	return transactions, total, nil
}

// GetDailyPostsFree gets remaining free posts for today
func (r *Repository) GetDailyPostsFree(ctx context.Context, accountID string) (int, error) {
	var remaining int
	var resetDate time.Time

	err := r.db.QueryRow(ctx, `
		SELECT COALESCE(daily_posts_free_remaining, 1), COALESCE(daily_posts_reset_at, CURRENT_DATE)
		FROM accounts
		WHERE account_id = $1
	`, accountID).Scan(&remaining, &resetDate)

	if err != nil {
		return 0, err
	}

	// Check if reset date is today
	today := time.Now().UTC().Truncate(24 * time.Hour)
	if resetDate.Before(today) {
		// Reset counter
		_, err := r.db.Exec(ctx, `
			UPDATE accounts
			SET daily_posts_free_remaining = 1,
				daily_posts_reset_at = $1
			WHERE account_id = $2
		`, today, accountID)

		if err != nil {
			return 0, err
		}

		return 1, nil
	}

	return remaining, nil
}

// DecrementFreePosts decrements the free post counter
func (r *Repository) DecrementFreePosts(ctx context.Context, tx pgx.Tx, accountID string) error {
	_, err := tx.Exec(ctx, `
		UPDATE accounts
		SET daily_posts_free_remaining = daily_posts_free_remaining - 1
		WHERE account_id = $1 AND daily_posts_free_remaining > 0
	`, accountID)

	return err
}
