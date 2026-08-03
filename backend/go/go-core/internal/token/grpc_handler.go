package token

import (
	"context"
	"fmt"
	"strings"
	"time"

	pb "kudos/go-core/pkg/grpc/token"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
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

// mapErrorToGrpcStatus converts service errors to appropriate gRPC status codes
func mapErrorToGrpcStatus(err error) error {
	if err == nil {
		return nil
	}

	msg := err.Error()

	// Database/transaction errors → INTERNAL (500)
	// Check these FIRST to avoid false positives with user-facing patterns
	if strings.Contains(msg, "failed to") ||
		strings.Contains(msg, "SQLSTATE") ||
		strings.Contains(msg, "prepared statement") ||
		strings.Contains(msg, "connection") {
		return status.Error(codes.Internal, msg)
	}

	// Validation errors → INVALID_ARGUMENT (400)
	if strings.Contains(msg, "is required") ||
		strings.Contains(msg, "must be") ||
		strings.Contains(msg, "cannot exceed") ||
		strings.Contains(msg, "must be greater than") {
		return status.Error(codes.InvalidArgument, msg)
	}

	// Not found errors → NOT_FOUND (404)
	if strings.Contains(msg, "not found") {
		return status.Error(codes.NotFound, msg)
	}

	// Already exists / duplicate errors → ALREADY_EXISTS (409)
	// More specific to avoid matching database errors like "prepared statement already exists"
	if strings.Contains(msg, "already spent") ||
		strings.Contains(msg, "already unliked") {
		return status.Error(codes.AlreadyExists, msg)
	}

	// Business logic violations → FAILED_PRECONDITION (412)
	if strings.Contains(msg, "cannot spend tokens on your own content") ||
		strings.Contains(msg, "insufficient balance") ||
		strings.Contains(msg, "window expired") ||
		strings.Contains(msg, "unauthorized") {
		return status.Error(codes.FailedPrecondition, msg)
	}

	// Default to internal error
	return status.Error(codes.Internal, msg)
}

// SpendTokens implements the gRPC endpoint
func (h *GrpcHandler) SpendTokens(ctx context.Context, req *pb.TokenSpendRequest) (*pb.TokenSpendResponse, error) {
	// Convert protobuf request to internal request
	// Use GetPageId() to safely handle nil pointer - it returns empty string if nil
	spendReq := &SpendTokensRequest{
		AccountID:  req.AccountId,
		PageID:     req.GetPageId(),
		TargetType: req.TargetType,
		TargetID:   req.TargetId,
		Amount:     req.Amount,
	}

	// Call service
	result, err := h.service.SpendTokens(ctx, spendReq)
	if err != nil {
		return nil, mapErrorToGrpcStatus(err)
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
		return nil, mapErrorToGrpcStatus(err)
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
		return nil, mapErrorToGrpcStatus(err)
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
		return nil, mapErrorToGrpcStatus(err)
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
		return nil, mapErrorToGrpcStatus(err)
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
		return nil, mapErrorToGrpcStatus(err)
	}

	message := "Comment posted for free"
	if !wasFree {
		message = fmt.Sprintf("Comment cost %.1f tokens", h.service.config.CommentCost)
	}

	return &pb.ChargeCommentResponse{
		Success: true,
		WasFree: wasFree,
		Message: message,
	}, nil
}

// GetPostCost implements the gRPC endpoint
func (h *GrpcHandler) GetPostCost(ctx context.Context, req *pb.PostCostRequest) (*pb.PostCostResponse, error) {
	result, err := h.service.GetPostCost(ctx, req.AccountId)
	if err != nil {
		return nil, mapErrorToGrpcStatus(err)
	}

	return &pb.PostCostResponse{
		IsFree:               result.IsFree,
		Cost:                 result.Cost,
		FreeRemaining:        int32(result.FreeRemaining),
		HasSufficientBalance: result.HasSufficient,
		CurrentBalance:       result.CurrentBalance,
	}, nil
}

// ChargePost implements the gRPC endpoint
func (h *GrpcHandler) ChargePost(ctx context.Context, req *pb.ChargePostRequest) (*pb.ChargePostResponse, error) {
	wasFree, err := h.service.ChargeForPost(ctx, req.AccountId)
	if err != nil {
		return nil, mapErrorToGrpcStatus(err)
	}

	message := "Post created for free"
	if !wasFree {
		message = "Post cost 1 token"
	}

	return &pb.ChargePostResponse{
		Success: true,
		WasFree: wasFree,
		Message: message,
	}, nil
}
