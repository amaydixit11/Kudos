package token

import (
	"context"
	"fmt"
	"log"
	"time"

	"kudos/go-core/internal/config"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Service struct {
	repo   *Repository
	db     *pgxpool.Pool
	config *config.Config
}

func NewService(db *pgxpool.Pool, cfg *config.Config) *Service {
	return &Service{
		repo:   NewRepository(db),
		db:     db,
		config: cfg,
	}
}

func (s *Service) SpendTokens(ctx context.Context, req *SpendTokensRequest) (*SpendTokensResponse, error) {
	// Validation
	if err := s.validateSpendRequest(req); err != nil {
		return nil, err
	}

	// Check for duplicate transaction
	exists, err := s.repo.CheckDuplicateTransaction(ctx, req.AccountID, req.TargetID)
	if err != nil {
		return nil, fmt.Errorf("failed to check duplicate: %w", err)
	}
	if exists {
		return nil, fmt.Errorf("you have already spent tokens on this content")
	}

	// Get content creator
	creatorAccountID, creatorPageID, err := s.repo.GetContentCreator(ctx, req.TargetType, req.TargetID)
	if err != nil {
		return nil, fmt.Errorf("content not found: %w", err)
	}

	// Prevent self-spending
	if req.AccountID == creatorAccountID {
		return nil, fmt.Errorf("cannot spend tokens on your own content")
	}

	// Start transaction with panic recovery
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to start transaction: %w", err)
	}

	// ENHANCED: Add defer with panic recovery and explicit rollback
	var committed bool
	defer func() {
		if p := recover(); p != nil {
			tx.Rollback(ctx)
			log.Printf("❌ PANIC in SpendTokens transaction: %v", p)
			log.Printf("   Account: %s, Target: %s, Amount: %.2f",
				req.AccountID, req.TargetID, req.Amount)
		} else if !committed {
			if err := tx.Rollback(ctx); err != nil {
				log.Printf("⚠️  Failed to rollback transaction: %v", err)
			} else {
				log.Printf("🔄 Transaction rolled back - Account: %s, Target: %s",
					req.AccountID, req.TargetID)
			}
		}
	}()

	// Get spender balance (with row lock)
	spenderBalance, err := s.repo.GetAccountBalance(ctx, tx, req.AccountID)
	if err != nil {
		return nil, err
	}

	// Check sufficient balance
	if spenderBalance < req.Amount {
		return nil, fmt.Errorf("insufficient balance: have %.2f, need %.2f",
			spenderBalance, req.Amount)
	}

	// Calculate token distribution
	tokensToCreator := req.Amount * s.config.Economy.Like.Creator
	tokensToGov := req.Amount * s.config.Economy.Like.Pool
	tokensBurned := req.Amount * s.config.Economy.Like.Burn

	// Deduct from spender
	newSpenderBalance := spenderBalance - req.Amount
	if err := s.repo.UpdateAccountBalance(ctx, tx, req.AccountID, newSpenderBalance); err != nil {
		return nil, fmt.Errorf("failed to deduct tokens: %w", err)
	}

	// Add to creator
	creatorBalance, err := s.repo.GetAccountBalance(ctx, tx, creatorAccountID)
	if err != nil {
		return nil, fmt.Errorf("failed to get creator balance: %w", err)
	}
	newCreatorBalance := creatorBalance + tokensToCreator
	if err := s.repo.UpdateAccountBalance(ctx, tx, creatorAccountID, newCreatorBalance); err != nil {
		return nil, fmt.Errorf("failed to add tokens to creator: %w", err)
	}

	// Update account stats
	if err := s.repo.UpdateAccountStats(ctx, tx, req.AccountID, req.Amount, 0); err != nil {
		return nil, fmt.Errorf("failed to update spender stats: %w", err)
	}
	if err := s.repo.UpdateAccountStats(ctx, tx, creatorAccountID, 0, tokensToCreator); err != nil {
		return nil, fmt.Errorf("failed to update creator stats: %w", err)
	}

	// Update content token count
	if err := s.repo.UpdateContentTokens(ctx, tx, req.TargetType, req.TargetID, req.Amount); err != nil {
		return nil, fmt.Errorf("failed to update content tokens: %w", err)
	}

	// Create transaction record
	canUnlikeUntil := time.Now().Add(time.Duration(s.config.UnlikeWindow) * time.Minute)
	trans := &Transaction{
		SpenderAccountID:   req.AccountID,
		TargetType:         req.TargetType,
		TargetID:           req.TargetID,
		TokensSpent:        req.Amount,
		TokensToCreator:    tokensToCreator,
		TokensToGovernment: tokensToGov,
		TokensBurned:       tokensBurned,
		RecipientAccountID: &creatorAccountID,
		CanUnlikeUntil:     canUnlikeUntil,
	}

	var spenderPageID *string
	if req.PageID != "" {
		spenderPageID = &req.PageID
	}

	if err := s.repo.CreateTransaction(ctx, tx, trans, spenderPageID, &creatorPageID); err != nil {
		return nil, fmt.Errorf("failed to create transaction: %w", err)
	}

	if err := s.repo.AddToGovernmentPool(ctx, tx, tokensToGov); err != nil {
		return nil, fmt.Errorf("failed to add to government pool: %w", err)
	}

	// Commit transaction
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("failed to commit transaction: %w", err)
	}
	committed = true

	log.Printf("✅ Token spend successful - TX: %s, Amount: %.2f",
		trans.ID, req.Amount)

	return &SpendTokensResponse{
		Success:            true,
		TransactionID:      trans.ID,
		TokensSpent:        req.Amount,
		TokensToCreator:    tokensToCreator,
		TokensToGovernment: tokensToGov,
		TokensBurned:       tokensBurned,
		NewBalance:         newSpenderBalance,
		CanUnlikeUntil:     canUnlikeUntil,
	}, nil
}

// Unlike handles token refund (within time window)
func (s *Service) Unlike(ctx context.Context, req *UnlikeRequest) (*UnlikeResponse, error) {
	// Start transaction
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to start transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// Get transaction (with row lock)
	trans, err := s.repo.GetTransaction(ctx, tx, req.TransactionID)
	if err != nil {
		return nil, fmt.Errorf("transaction not found: %w", err)
	}

	// Verify ownership
	if trans.SpenderAccountID != req.AccountID {
		return nil, fmt.Errorf("unauthorized: transaction does not belong to you")
	}

	// Check if already unliked
	if trans.UnlikedAt != nil {
		return nil, fmt.Errorf("transaction already unliked")
	}

	// Check time window
	if time.Now().After(trans.CanUnlikeUntil) {
		return nil, fmt.Errorf("unlike window expired (5 minutes)")
	}

	// Refund to spender
	spenderBalance, err := s.repo.GetAccountBalance(ctx, tx, trans.SpenderAccountID)
	if err != nil {
		return nil, err
	}
	newSpenderBalance := spenderBalance + trans.TokensSpent
	if err := s.repo.UpdateAccountBalance(ctx, tx, trans.SpenderAccountID, newSpenderBalance); err != nil {
		return nil, err
	}

	// Deduct from creator
	if trans.RecipientAccountID != nil {
		creatorBalance, err := s.repo.GetAccountBalance(ctx, tx, *trans.RecipientAccountID)
		if err != nil {
			return nil, err
		}
		newCreatorBalance := creatorBalance - trans.TokensToCreator
		if err := s.repo.UpdateAccountBalance(ctx, tx, *trans.RecipientAccountID, newCreatorBalance); err != nil {
			return nil, err
		}
	}

	// Update account stats (reverse)
	if err := s.repo.UpdateAccountStats(ctx, tx, trans.SpenderAccountID, -trans.TokensSpent, 0); err != nil {
		return nil, err
	}
	if trans.RecipientAccountID != nil {
		if err := s.repo.UpdateAccountStats(ctx, tx, *trans.RecipientAccountID, 0, -trans.TokensToCreator); err != nil {
			return nil, err
		}
	}

	// Update content token count (reverse)
	if err := s.repo.UpdateContentTokens(ctx, tx, trans.TargetType, trans.TargetID, -trans.TokensSpent); err != nil {
		return nil, err
	}

	// Mark transaction as unliked
	if err := s.repo.MarkTransactionUnliked(ctx, tx, req.TransactionID); err != nil {
		return nil, err
	}

	if err := s.repo.AddToGovernmentPool(ctx, tx, -trans.TokensToGovernment); err != nil {
		return nil, fmt.Errorf("failed to reverse government pool share: %w", err)
	}

	// Commit transaction
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return &UnlikeResponse{
		Success:      true,
		TokensRefund: trans.TokensSpent,
		NewBalance:   newSpenderBalance,
	}, nil
}

// GetBalance retrieves account balance
func (s *Service) GetBalance(ctx context.Context, accountID string) (*BalanceResponse, error) {
	var balance, earned, spent float64

	err := s.db.QueryRow(ctx, `
		SELECT token_balance, tokens_earned_lifetime, tokens_spent_lifetime
		FROM accounts
		WHERE account_id = $1
	`, accountID).Scan(&balance, &earned, &spent)

	if err != nil {
		return nil, fmt.Errorf("failed to get balance: %w", err)
	}

	return &BalanceResponse{
		AccountID:            accountID,
		TokenBalance:         balance,
		TokensEarnedLifetime: earned,
		TokensSpentLifetime:  spent,
	}, nil
}

// GetTransactionHistory retrieves transaction history
func (s *Service) GetTransactionHistory(ctx context.Context, accountID string, limit, offset int) (*TransactionHistoryResponse, error) {
	transactions, total, err := s.repo.GetTransactionHistory(ctx, accountID, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("failed to get transaction history: %w", err)
	}

	hasMore := offset+limit < total

	return &TransactionHistoryResponse{
		Transactions: transactions,
		Total:        total,
		Limit:        limit,
		Offset:       offset,
		HasMore:      hasMore,
	}, nil
}

// GetCommentCost checks if comment is free or costs tokens
func (s *Service) GetCommentCost(ctx context.Context, accountID string) (*CommentCostResponse, error) {
	// Get remaining free comments
	freeRemaining, err := s.repo.GetDailyCommentsFree(ctx, accountID)
	if err != nil {
		return nil, fmt.Errorf("failed to check free comments: %w", err)
	}

	// Get current balance (no transaction needed for read-only)
	balance, err := s.repo.GetAccountBalanceNoTx(ctx, accountID)
	if err != nil {
		return nil, err
	}

	isFree := freeRemaining > 0
	cost := 0.0
	if !isFree {
		cost = s.config.CommentCost
	}

	hasSufficient := isFree || balance >= cost

	return &CommentCostResponse{
		IsFree:         isFree,
		Cost:           cost,
		FreeRemaining:  freeRemaining,
		HasSufficient:  hasSufficient,
		CurrentBalance: balance,
	}, nil
}

// ChargeForComment deducts tokens for a comment
func (s *Service) ChargeForComment(ctx context.Context, accountID string) (wasFree bool, err error) {
	// Check if comment is free
	freeRemaining, err := s.repo.GetDailyCommentsFree(ctx, accountID)
	if err != nil {
		return false, err
	}

	// Start transaction
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return false, fmt.Errorf("failed to start transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// If free comment available
	if freeRemaining > 0 {
		if err := s.repo.DecrementFreeComments(ctx, tx, accountID); err != nil {
			return false, err
		}
		if err := tx.Commit(ctx); err != nil {
			return false, err
		}
		return true, nil
	}

	// Otherwise, charge tokens
	balance, err := s.repo.GetAccountBalance(ctx, tx, accountID)
	if err != nil {
		return false, err
	}

	if balance < s.config.CommentCost {
		return false, fmt.Errorf("insufficient balance for comment: need %.2f tokens", s.config.CommentCost)
	}

	newBalance := balance - s.config.CommentCost
	if err := s.repo.UpdateAccountBalance(ctx, tx, accountID, newBalance); err != nil {
		return false, err
	}

	// Update stats
	if err := s.repo.UpdateAccountStats(ctx, tx, accountID, s.config.CommentCost, 0); err != nil {
		return false, err
	}

	if err := s.repo.AddToGovernmentPool(ctx, tx, s.config.CommentCost); err != nil {
		return false, fmt.Errorf("failed to add to government pool: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return false, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return false, nil
}

// validateSpendRequest validates token spend request
func (s *Service) validateSpendRequest(req *SpendTokensRequest) error {
	if req.AccountID == "" {
		return fmt.Errorf("account_id is required")
	}
	if req.TargetType == "" {
		return fmt.Errorf("target_type is required")
	}
	if req.TargetType != "post" && req.TargetType != "comment" {
		return fmt.Errorf("target_type must be 'post' or 'comment'")
	}
	if req.TargetID == "" {
		return fmt.Errorf("target_id is required")
	}
	if req.Amount <= 0 {
		return fmt.Errorf("amount must be greater than 0")
	}
	if req.Amount > 1000 {
		return fmt.Errorf("amount cannot exceed 1000 tokens per transaction")
	}

	return nil
}

// GetPostCost checks if post is free or costs tokens
func (s *Service) GetPostCost(ctx context.Context, accountID string) (*PostCostResponse, error) {
	// Get remaining free posts
	freeRemaining, err := s.repo.GetDailyPostsFree(ctx, accountID)
	if err != nil {
		return nil, fmt.Errorf("failed to check free posts: %w", err)
	}

	// Get current balance (no transaction needed for read-only)
	balance, err := s.repo.GetAccountBalanceNoTx(ctx, accountID)
	if err != nil {
		return nil, err
	}

	isFree := freeRemaining > 0
	cost := 0.0
	if !isFree {
		cost = s.config.PostCost
	}

	hasSufficient := isFree || balance >= cost

	return &PostCostResponse{
		IsFree:         isFree,
		Cost:           cost,
		FreeRemaining:  freeRemaining,
		HasSufficient:  hasSufficient,
		CurrentBalance: balance,
	}, nil
}

// ChargeForPost deducts tokens for a post
func (s *Service) ChargeForPost(ctx context.Context, accountID string) (wasFree bool, err error) {
	// Check if post is free
	freeRemaining, err := s.repo.GetDailyPostsFree(ctx, accountID)
	if err != nil {
		return false, err
	}

	// Start transaction
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return false, fmt.Errorf("failed to start transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	// If free post available
	if freeRemaining > 0 {
		if err := s.repo.DecrementFreePosts(ctx, tx, accountID); err != nil {
			return false, err
		}
		if err := tx.Commit(ctx); err != nil {
			return false, err
		}
		return true, nil
	}

	// Otherwise, charge tokens
	balance, err := s.repo.GetAccountBalance(ctx, tx, accountID)
	if err != nil {
		return false, err
	}

	if balance < s.config.PostCost {
		return false, fmt.Errorf("insufficient balance for post: need %.2f tokens", s.config.PostCost)
	}

	newBalance := balance - s.config.PostCost
	if err := s.repo.UpdateAccountBalance(ctx, tx, accountID, newBalance); err != nil {
		return false, err
	}

	// Update stats
	if err := s.repo.UpdateAccountStats(ctx, tx, accountID, s.config.PostCost, 0); err != nil {
		return false, err
	}

	if err := s.repo.AddToGovernmentPool(ctx, tx, s.config.PostCost); err != nil {
		return false, fmt.Errorf("failed to add to government pool: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return false, fmt.Errorf("failed to commit transaction: %w", err)
	}

	return false, nil
}
