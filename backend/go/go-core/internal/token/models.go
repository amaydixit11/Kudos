package token

import (
	"time"
)

// SpendTokensRequest represents a request to spend tokens
type SpendTokensRequest struct {
	AccountID  string  `json:"account_id"`
	PageID     string  `json:"page_id"`
	TargetType string  `json:"target_type"` // "post" or "comment"
	TargetID   string  `json:"target_id"`
	Amount     float64 `json:"amount"`
}

// SpendTokensResponse represents the response after spending tokens
type SpendTokensResponse struct {
	Success            bool      `json:"success"`
	TransactionID      string    `json:"transaction_id"`
	TokensSpent        float64   `json:"tokens_spent"`
	TokensToCreator    float64   `json:"tokens_to_creator"`
	TokensToGovernment float64   `json:"tokens_to_government"`
	TokensBurned       float64   `json:"tokens_burned"`
	NewBalance         float64   `json:"new_balance"`
	CanUnlikeUntil     time.Time `json:"can_unlike_until"`
}

// UnlikeRequest represents a request to unlike (refund tokens)
type UnlikeRequest struct {
	AccountID     string `json:"account_id"`
	TransactionID string `json:"transaction_id"`
}

// UnlikeResponse represents the response after unliking
type UnlikeResponse struct {
	Success      bool    `json:"success"`
	TokensRefund float64 `json:"tokens_refunded"`
	NewBalance   float64 `json:"new_balance"`
}

// BalanceResponse represents account balance info
type BalanceResponse struct {
	AccountID            string  `json:"account_id"`
	TokenBalance         float64 `json:"token_balance"`
	TokensEarnedLifetime float64 `json:"tokens_earned_lifetime"`
	TokensSpentLifetime  float64 `json:"tokens_spent_lifetime"`
}

// TransactionHistoryResponse represents transaction history
type TransactionHistoryResponse struct {
	Transactions []Transaction `json:"transactions"`
	Total        int           `json:"total"`
	Limit        int           `json:"limit"`
	Offset       int           `json:"offset"`
	HasMore      bool          `json:"has_more"`
}

type Transaction struct {
	ID                 string     `json:"transaction_id"`
	SpenderAccountID   string     `json:"spender_account_id"`
	TargetType         string     `json:"target_type"`
	TargetID           string     `json:"target_id"`
	TokensSpent        float64    `json:"tokens_spent"`
	TokensToCreator    float64    `json:"tokens_to_creator"`
	TokensToGovernment float64    `json:"tokens_to_government"`
	TokensBurned       float64    `json:"tokens_burned"`
	RecipientAccountID *string    `json:"recipient_account_id,omitempty"`
	CanUnlikeUntil     time.Time  `json:"can_unlike_until"`
	UnlikedAt          *time.Time `json:"unliked_at,omitempty"`
	CreatedAt          time.Time  `json:"created_at"`
}

// CommentCostRequest represents a request to check comment cost
type CommentCostRequest struct {
	AccountID string `json:"account_id"`
}

// CommentCostResponse represents the cost of commenting
type CommentCostResponse struct {
	IsFree         bool    `json:"is_free"`
	Cost           float64 `json:"cost"`
	FreeRemaining  int     `json:"free_remaining"`
	HasSufficient  bool    `json:"has_sufficient_balance"`
	CurrentBalance float64 `json:"current_balance"`
}

// ErrorResponse represents an error
type ErrorResponse struct {
	Error   string `json:"error"`
	Message string `json:"message"`
}

// PostCostResponse represents the cost of posting
type PostCostResponse struct {
	IsFree         bool    `json:"is_free"`
	Cost           float64 `json:"cost"`
	FreeRemaining  int     `json:"free_remaining"`
	HasSufficient  bool    `json:"has_sufficient_balance"`
	CurrentBalance float64 `json:"current_balance"`
}
