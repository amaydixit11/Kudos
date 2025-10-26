import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryClient";
import { commentsApi, CreateCommentRequest } from "@/lib/api/endpoints/comments.api";

export function useCommentsByPost(
  postId: string,
  filters?: { limit?: number; offset?: number }
) {
  return useQuery({
    queryKey: queryKeys.comments.byPost(postId, filters),
    queryFn: () => commentsApi.getByPost(postId, filters),
    enabled: !!postId,
  });
}

export function useComment(commentId: string) {
  return useQuery({
    queryKey: queryKeys.comments.detail(commentId),
    queryFn: () => commentsApi.getById(commentId),
    enabled: !!commentId,
  });
}

export function useCreateComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      postId,
      data,
    }: {
      postId: string;
      data: CreateCommentRequest;
    }) => commentsApi.create(postId, data),
    onSuccess: (_, variables) => {
      // Invalidate comments for this post
      queryClient.invalidateQueries({
        queryKey: queryKeys.comments.byPost(variables.postId),
      });
      // Invalidate the post to update comment count
      queryClient.invalidateQueries({
        queryKey: queryKeys.posts.detail(variables.postId),
      });
      // Invalidate comment cost
      queryClient.invalidateQueries({
        queryKey: queryKeys.tokens.commentCost,
      });
      // Invalidate balance
      queryClient.invalidateQueries({
        queryKey: queryKeys.tokens.balance,
      });
    },
  });
}

export function useDeleteComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => commentsApi.delete(commentId),
    onMutate: async (commentId) => {
      // Get comment before deletion
      const comment = queryClient.getQueryData<any>(
        queryKeys.comments.detail(commentId)
      );
      return { comment };
    },
    onSuccess: (_, commentId, context) => {
      // Remove from cache
      queryClient.removeQueries({
        queryKey: queryKeys.comments.detail(commentId),
      });
      // Invalidate lists
      if (context?.comment) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.comments.byPost(context.comment.post_id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.posts.detail(context.comment.post_id),
        });
      }
    },
  });
}
