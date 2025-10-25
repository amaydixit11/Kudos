package feed

import (
	"context"
	"fmt"

	pb "kudos/go-core/pkg/grpc/feed"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct {
	pb.UnimplementedFeedServiceServer
	service *Service
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{
		service: NewService(db),
	}
}

// GetGlobalFeed implements the gRPC endpoint
func (h *Handler) GetGlobalFeed(ctx context.Context, req *pb.FeedRequest) (*pb.FeedResponse, error) {
	// Convert proto request to internal model
	feedReq := &FeedRequest{
		QueueLevels: convertQueueLevels(req.QueueLevels),
		Limit:       int(req.Limit),
		Offset:      int(req.Offset),
		SortBy:      "",
	}

	if req.SortBy != nil {
		feedReq.SortBy = *req.SortBy
	}

	if req.AccountId != nil {
		feedReq.AccountID = req.AccountId
	}

	// Get feed
	result, err := h.service.GetGlobalFeed(ctx, feedReq)
	if err != nil {
		return nil, fmt.Errorf("failed to get global feed: %w", err)
	}

	// Convert to proto response
	return convertToProtoResponse(result), nil
}

// GetPersonalizedFeed implements the gRPC endpoint
func (h *Handler) GetPersonalizedFeed(ctx context.Context, req *pb.PersonalizedFeedRequest) (*pb.FeedResponse, error) {
	// Convert proto request to internal model
	feedReq := &PersonalizedFeedRequest{
		AccountID: req.AccountId,
		Limit:     int(req.Limit),
		Offset:    int(req.Offset),
	}

	if req.Preferences != nil {
		if req.Preferences.MinTokens != nil {
			feedReq.MinTokens = req.Preferences.MinTokens
		}
		if req.Preferences.MaxQueueLevel != nil {
			maxLevel := int(*req.Preferences.MaxQueueLevel)
			feedReq.MaxQueueLevel = &maxLevel
		}
	}

	// Get personalized feed
	result, err := h.service.GetPersonalizedFeed(ctx, feedReq)
	if err != nil {
		return nil, fmt.Errorf("failed to get personalized feed: %w", err)
	}

	// Convert to proto response
	return convertToProtoResponse(result), nil
}

// GetTrendingPosts implements the gRPC endpoint
func (h *Handler) GetTrendingPosts(ctx context.Context, req *pb.TrendingPostsRequest) (*pb.FeedResponse, error) {
	// Convert proto request to internal model
	trendingReq := &TrendingRequest{
		TimeWindow: req.TimeWindow,
		Limit:      int(req.Limit),
	}

	// Get trending posts
	result, err := h.service.GetTrendingPosts(ctx, trendingReq)
	if err != nil {
		return nil, fmt.Errorf("failed to get trending posts: %w", err)
	}

	// Convert to proto response
	return convertToProtoResponse(result), nil
}

// Helper functions

func convertQueueLevels(levels []int32) []int {
	result := make([]int, len(levels))
	for i, l := range levels {
		result[i] = int(l)
	}
	return result
}

func convertToProtoResponse(resp *FeedResponse) *pb.FeedResponse {
	posts := make([]*pb.FeedPost, len(resp.Posts))
	for i, p := range resp.Posts {
		posts[i] = &pb.FeedPost{
			PostId:              p.PostID,
			PageId:              p.PageID,
			Username:            p.Username,
			DisplayName:         p.DisplayName,
			Content:             p.Content,
			TotalTokensReceived: p.TotalTokensReceived,
			UniqueSpendersCount: int32(p.UniqueSpendersCount),
			CommentsCount:       int32(p.CommentsCount),
			ViewsCount:          fmt.Sprintf("%d", p.ViewsCount),
			QueueLevel:          int32(p.QueueLevel),
			VisibilityScore:     p.VisibilityScore,
			EngagementVelocity:  p.EngagementVelocity,
			CreatedAt:           p.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
			UpdatedAt:           p.UpdatedAt.Format("2006-01-02T15:04:05Z07:00"),
		}

		if p.AvatarURL != nil {
			posts[i].AvatarUrl = p.AvatarURL
		}

		if p.HasSpent != nil {
			posts[i].HasSpent = p.HasSpent
		}

		if p.TokensSpentByMe != nil {
			posts[i].TokensSpentByMe = p.TokensSpentByMe
		}
	}

	pbResp := &pb.FeedResponse{
		Posts: posts,
		Pagination: &pb.Pagination{
			Total:   int32(resp.Total),
			Limit:   int32(resp.Limit),
			Offset:  int32(resp.Offset),
			HasMore: resp.HasMore,
		},
	}

	if resp.QueueDistribution != nil {
		pbResp.QueueDistribution = &pb.QueueDistribution{
			Queue_0: int32(resp.QueueDistribution.Queue0),
			Queue_1: int32(resp.QueueDistribution.Queue1),
			Queue_2: int32(resp.QueueDistribution.Queue2),
		}
	}

	return pbResp
}
