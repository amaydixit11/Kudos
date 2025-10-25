// internal/feed/handler.go
package feed

import (
	"context"
	"log"

	pb "kudos/go-core/pkg/proto/feed"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// Ensure Service implements pb.FeedServiceServer
var _ pb.FeedServiceServer = (*Service)(nil)

// ============================================================================
// GRPC HANDLERS
// ============================================================================

func (s *Service) GetGlobalFeed(ctx context.Context, req *pb.FeedRequest) (*pb.FeedResponse, error) {
	// Validate request
	if err := validateFeedRequest(req); err != nil {
		return nil, status.Error(codes.InvalidArgument, err.Error())
	}

	// Convert proto request to internal model
	feedReq := &FeedRequest{
		AccountID:   getStringValue(req.AccountId),
		QueueLevels: req.QueueLevels,
		Limit:       int(req.Limit),
		Offset:      int(req.Offset),
		SortBy:      getStringValue(req.SortBy),
	}

	// Generate feed
	response, err := s.GenerateGlobalFeed(ctx, feedReq)
	if err != nil {
		log.Printf("GetGlobalFeed error: %v", err)
		return nil, status.Error(codes.Internal, "failed to generate feed")
	}

	// Convert to proto response
	return convertToProtoResponse(response), nil
}

func (s *Service) GetPersonalizedFeed(ctx context.Context, req *pb.PersonalizedFeedRequest) (*pb.FeedResponse, error) {
	// Validate request
	if req.AccountId == "" {
		return nil, status.Error(codes.InvalidArgument, "account_id is required")
	}

	if req.Limit == 0 {
		req.Limit = 20
	}

	// Convert proto request
	feedReq := &PersonalizedFeedRequest{
		AccountID: req.AccountId,
		Limit:     int(req.Limit),
		Offset:    int(req.Offset),
	}

	// Add preferences if provided
	if req.Preferences != nil {
		feedReq.Preferences = &UserPreference{
			AccountID:     req.AccountId,
			MinTokens:     getFloat64Pointer(req.Preferences.MinTokens),
			MaxQueueLevel: getInt32Pointer(req.Preferences.MaxQueueLevel),
		}
	}

	// Generate personalized feed
	response, err := s.GeneratePersonalizedFeed(ctx, feedReq)
	if err != nil {
		log.Printf("GetPersonalizedFeed error: %v", err)
		return nil, status.Error(codes.Internal, "failed to generate personalized feed")
	}

	return convertToProtoResponse(response), nil
}

func (s *Service) GetTrendingPosts(ctx context.Context, req *pb.TrendingPostsRequest) (*pb.FeedResponse, error) {
	// Validate time window
	if req.TimeWindow != "hour" && req.TimeWindow != "day" && req.TimeWindow != "week" {
		return nil, status.Error(codes.InvalidArgument, "time_window must be 'hour', 'day', or 'week'")
	}

	if req.Limit == 0 {
		req.Limit = 20
	}

	// Convert to internal request
	trendingReq := &TrendingPostsRequest{
		TimeWindow: req.TimeWindow,
		Limit:      int(req.Limit),
	}

	// Get trending posts
	response, err := s.GetTrendingPosts(ctx, trendingReq)
	if err != nil {
		log.Printf("GetTrendingPosts error: %v", err)
		return nil, status.Error(codes.Internal, "failed to get trending posts")
	}

	return convertToProtoResponse(response), nil
}

// ============================================================================
// VALIDATION
// ============================================================================

func validateFeedRequest(req *pb.FeedRequest) error {
	if req.Limit <= 0 || req.Limit > 100 {
		req.Limit = 20
	}

	if req.Offset < 0 {
		req.Offset = 0
	}

	return nil
}

// ============================================================================
// CONVERSION HELPERS
// ============================================================================

func convertToProtoResponse(response *FeedResponse) *pb.FeedResponse {
	pbPosts := make([]*pb.FeedPost, len(response.Posts))

	for i, post := range response.Posts {
		pbPosts[i] = &pb.FeedPost{
			PostId:              post.PostID,
			PageId:              post.PageID,
			Username:            post.Username,
			DisplayName:         post.DisplayName,
			AvatarUrl:           getStringPointer(post.AvatarURL),
			Content:             post.Content,
			TotalTokensReceived: post.TotalTokensReceived,
			UniqueSpendersCount: int32(post.UniqueSpendersCount),
			CommentsCount:       int32(post.CommentsCount),
			ViewsCount:          post.ViewsCount,
			QueueLevel:          int32(post.QueueLevel),
			VisibilityScore:     post.VisibilityScore,
			EngagementVelocity:  post.EngagementVelocity,
			CreatedAt:           post.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
			UpdatedAt:           post.UpdatedAt.Format("2006-01-02T15:04:05Z07:00"),
		}

		// Add user-specific fields if available
		if post.HasSpent != nil {
			pbPosts[i].HasSpent = *post.HasSpent
		}
		if post.TokensSpentByMe != nil {
			pbPosts[i].TokensSpentByMe = *post.TokensSpentByMe
		}
	}

	return &pb.FeedResponse{
		Posts: pbPosts,
		Pagination: &pb.Pagination{
			Total:   int32(response.Pagination.Total),
			Limit:   int32(response.Pagination.Limit),
			Offset:  int32(response.Pagination.Offset),
			HasMore: response.Pagination.HasMore,
		},
		QueueDistribution: &pb.QueueDistribution{
			Queue_0: int32(response.QueueDistribution.Queue0),
			Queue_1: int32(response.QueueDistribution.Queue1),
			Queue_2: int32(response.QueueDistribution.Queue2),
		},
	}
}

func getStringValue(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func getStringPointer(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func getFloat64Pointer(f *float64) *float64 {
	if f == nil || *f == 0 {
		return nil
	}
	return f
}

func getInt32Pointer(i *int32) *int {
	if i == nil || *i == 0 {
		return nil
	}
	val := int(*i)
	return &val
}
