package token

import (
	"context"
	"fmt"
	"time"

	pb "kudos/go-core/pkg/grpc/token"
)

type GrpcHandler struct {
	pb.UnimplementedTokenServiceServer
	service *Service
}

func NewGrpcHandler(service *Service) *GrpcHandler {
	return &GrpcHandler{
		service: service,
	}
}

// SpendTokens implements the gRPC endpoint
func (h *GrpcHandler) SpendTokens(ctx context.Context, req *pb.TokenSpendRequest) (*pb.TokenSpendResponse, error) {
	// Convert protobuf request to internal request
	spendReq := &SpendTokensRequest{
		AccountID:  req.AccountId,
		PageID:     *req.PageId,
		TargetType: req.TargetType,
		TargetID:   req.TargetId,
		Amount:     req.Amount,
	}

	// Call service
	result, err := h.service.SpendTokens(ctx, spendReq)
	if err != nil {
		return nil, fmt.Errorf("spend tokens failed: %w", err)
	}

	// Convert internal response to protobuf
	return &pb.TokenSpendResponse{
		Success:            result.Success,
		TransactionId:      result.TransactionID,
		TokensSpent:        result.TokensSpent,
		TokensToCreator:    result.TokensToCreator,
		TokensToGovernment: result.TokensToGovernment,
		TokensBurned:       result.TokensBurned,
		NewBalance:         result.NewBalance,
		CanUnlikeUntil:     result.CanUnlikeUntil.Format(time.RFC3339),
	}, nil
}

// UnlikeContent implements the gRPC endpoint
func (h *GrpcHandler) UnlikeContent(ctx context.Context, req *pb.TokenUnlikeRequest) (*pb.TokenUnlikeResponse, error) {
	// Convert protobuf request to internal request
	unlikeReq := &UnlikeRequest{
		AccountID:     req.AccountId,
		TransactionID: req.TransactionId,
	}

	// Call service
	result, err := h.service.Unlike(ctx, unlikeReq)
	if err != nil {
		return nil, fmt.Errorf("unlike failed: %w", err)
	}

	// Convert internal response to protobuf
	return &pb.TokenUnlikeResponse{
		Success:        result.Success,
		TokensRefunded: result.TokensRefund,
		NewBalance:     result.NewBalance,
	}, nil
}

// GetBalance implements the gRPC endpoint
func (h *GrpcHandler) GetBalance(ctx context.Context, req *pb.TokenBalanceRequest) (*pb.TokenBalanceResponse, error) {
	result, err := h.service.GetBalance(ctx, req.AccountId)
	if err != nil {
		return nil, fmt.Errorf("get balance failed: %w", err)
	}

	return &pb.TokenBalanceResponse{
		AccountId:            result.AccountID,
		TokenBalance:         result.TokenBalance,
		TokensEarnedLifetime: result.TokensEarnedLifetime,
		TokensSpentLifetime:  result.TokensSpentLifetime,
	}, nil
}

// GetTransactionHistory implements the gRPC endpoint
func (h *GrpcHandler) GetTransactionHistory(ctx context.Context, req *pb.TokenTransactionHistoryRequest) (*pb.TokenTransactionHistoryResponse, error) {
	result, err := h.service.GetTransactionHistory(ctx, req.AccountId, int(req.Limit), int(req.Offset))
	if err != nil {
		return nil, fmt.Errorf("get transaction history failed: %w", err)
	}

	// Convert transactions to protobuf
	transactions := make([]*pb.TokenTransaction, len(result.Transactions))
	for i, tx := range result.Transactions {
		transactions[i] = &pb.TokenTransaction{
			TransactionId:      tx.ID,
			SpenderAccountId:   tx.SpenderAccountID,
			TargetType:         tx.TargetType,
			TargetId:           tx.TargetID,
			TokensSpent:        tx.TokensSpent,
			TokensToCreator:    tx.TokensToCreator,
			TokensToGovernment: tx.TokensToGovernment,
			TokensBurned:       tx.TokensBurned,
			CanUnlikeUntil:     tx.CanUnlikeUntil.Format(time.RFC3339),
			CreatedAt:          tx.CreatedAt.Format(time.RFC3339),
		}

		if tx.RecipientAccountID != nil {
			transactions[i].RecipientAccountId = tx.RecipientAccountID
		}
		if tx.UnlikedAt != nil {
			unlikedAt := tx.UnlikedAt.Format(time.RFC3339)
			transactions[i].UnlikedAt = &unlikedAt
		}
	}

	return &pb.TokenTransactionHistoryResponse{
		Transactions: transactions,
		Total:        int32(result.Total),
		Limit:        int32(result.Limit),
		Offset:       int32(result.Offset),
		HasMore:      result.HasMore,
	}, nil
}

// GetCommentCost implements the gRPC endpoint
func (h *GrpcHandler) GetCommentCost(ctx context.Context, req *pb.CommentCostRequest) (*pb.CommentCostResponse, error) {
	result, err := h.service.GetCommentCost(ctx, req.AccountId)
	if err != nil {
		return nil, fmt.Errorf("get comment cost failed: %w", err)
	}

	return &pb.CommentCostResponse{
		IsFree:               result.IsFree,
		Cost:                 result.Cost,
		FreeRemaining:        int32(result.FreeRemaining),
		HasSufficientBalance: result.HasSufficient,
		CurrentBalance:       result.CurrentBalance,
	}, nil
}

// ChargeComment implements the gRPC endpoint
func (h *GrpcHandler) ChargeComment(ctx context.Context, req *pb.ChargeCommentRequest) (*pb.ChargeCommentResponse, error) {
	wasFree, err := h.service.ChargeForComment(ctx, req.AccountId)
	if err != nil {
		return nil, fmt.Errorf("charge comment failed: %w", err)
	}

	message := "Comment posted for free"
	if !wasFree {
		message = "Comment cost 1 token"
	}

	return &pb.ChargeCommentResponse{
		Success: true,
		WasFree: wasFree,
		Message: message,
	}, nil
}
