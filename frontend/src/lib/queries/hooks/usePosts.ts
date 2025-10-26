// src/lib/queries/hooks/use-posts.ts
import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { postsApi, type CreatePostRequest, type UpdatePostRequest } from '@/lib/api/endpoints/posts.api'
import { queryKeys } from '../queryClient'

export function usePost(postId: string) {
  return useQuery({
    queryKey: queryKeys.posts.detail(postId),
    queryFn: () => postsApi.getById(postId),
    enabled: !!postId,
  })
}

export function usePosts(filters?: { limit?: number; offset?: number; sort_by?: string }) {
  return useQuery({
    queryKey: queryKeys.posts.list(filters || {}),
    queryFn: () => postsApi.list(filters),
  })
}

export function useInfinitePosts(filters?: { limit?: number; sort_by?: string }) {
  return useInfiniteQuery({
    queryKey: queryKeys.posts.list(filters || {}),
    queryFn: ({ pageParam = 0 }) => 
      postsApi.list({ ...filters, offset: pageParam }),
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.pagination
      return pagination.has_more ? pagination.offset + pagination.limit : undefined
    },
    initialPageParam: 0,
  })
}

export function useUserPosts(username: string, filters?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: queryKeys.posts.userPosts(username, filters),
    queryFn: () => postsApi.getUserPosts(username, filters),
    enabled: !!username,
  })
}

export function useCreatePost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreatePostRequest) => postsApi.create(data),
    onSuccess: () => {
      // Invalidate all post lists
      queryClient.invalidateQueries({ queryKey: queryKeys.posts.lists() })
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.global() })
    },
  })
}

export function useUpdatePost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ postId, data }: { postId: string; data: UpdatePostRequest }) =>
      postsApi.update(postId, data),
    onSuccess: (_, variables) => {
      // Invalidate specific post and all lists
      queryClient.invalidateQueries({ queryKey: queryKeys.posts.detail(variables.postId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.posts.lists() })
    },
  })
}

export function useDeletePost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (postId: string) => postsApi.delete(postId),
    onSuccess: (_, postId) => {
      // Remove from cache and invalidate lists
      queryClient.removeQueries({ queryKey: queryKeys.posts.detail(postId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.posts.lists() })
      queryClient.invalidateQueries({ queryKey: queryKeys.feed.global() })
    },
  })
}