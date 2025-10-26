// src/lib/queries/hooks/use-tokens.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tokensApi, type SpendTokensRequest, type UnlikeRequest } from '@/lib/api/endpoints/tokens.api'
import { queryKeys } from '../queryClient'
import { useTokensStore } from '@/lib/stores/tokens.store'

export function useBalance() {
  const { setBalance } = useTokensStore()

  return useQuery({
    queryKey: queryKeys.tokens.balance,
    queryFn: async () => {
      const data = await tokensApi.getBalance()
      setBalance(data.token_balance)
      return data
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  })
}

export function useTransactions(filters?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: queryKeys.tokens.transactions(filters),
    queryFn: () => tokensApi.getTransactions(filters),
  })
}

export function useCommentCost() {
  return useQuery({
    queryKey: queryKeys.tokens.commentCost,
    queryFn: tokensApi.getCommentCost,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function useSpendTokens() {
  const queryClient = useQueryClient()
  const { updateBalance, recordSpend } = useTokensStore()

  return useMutation({
    mutationFn: (data: SpendTokensRequest) => tokensApi.spend(data),
    onSuccess: (response, variables) => {
      // Update balance immediately
      updateBalance(-response.tokens_spent)
      recordSpend(response.tokens_spent)

      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: queryKeys.tokens.balance })
      queryClient.invalidateQueries({ queryKey: queryKeys.tokens.transactions() })
      
      // Invalidate the post/comment that was spent on
      if (variables.target_type === 'post') {
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.posts.detail(variables.target_id) 
        })
      } else {
        queryClient.invalidateQueries({ 
          queryKey: queryKeys.comments.detail(variables.target_id) 
        })
      }
    },
  })
}

export function useUnlike() {
  const queryClient = useQueryClient()
  const { updateBalance } = useTokensStore()

  return useMutation({
    mutationFn: (data: UnlikeRequest) => tokensApi.unlike(data),
    onSuccess: (response) => {
      // Update balance
      updateBalance(response.tokens_refunded)

      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: queryKeys.tokens.balance })
      queryClient.invalidateQueries({ queryKey: queryKeys.tokens.transactions() })
    },
  })
}