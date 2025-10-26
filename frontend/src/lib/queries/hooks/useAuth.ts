// src/lib/queries/hooks/use-auth.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
// import { useAuthStore } from '@/lib/stores'
import { queryKeys } from '../queryClient'
import { useRouter } from 'next/navigation'
import { authApi, SendOtpRequest, VerifyOtpRequest } from '@/lib/api/endpoints/auth.api'
import { useAuthStore } from '@/lib/stores/auth.store'

export function useAuth() {
  const { token, user, page, isAuthenticated, setAuth, logout: storeLogout } = useAuthStore()
  const router = useRouter()
  const queryClient = useQueryClient()

  // Get current user
  const { data: userData, isLoading } = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: authApi.getMe,
    enabled: !!token && !user,
    staleTime: 10 * 60 * 1000, // 10 minutes
  })

  // Send OTP mutation
  const sendOtpMutation = useMutation({
    mutationFn: (data: SendOtpRequest) => authApi.sendOtp(data),
  })

  // Verify OTP mutation
  const verifyOtpMutation = useMutation({
    mutationFn: (data: VerifyOtpRequest) => authApi.verifyOtp(data),
    onSuccess: (response) => {
      const { account, tokens } = response
      setAuth(tokens.access, account)
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me })
    },
  })

  // Logout function
  const logout = () => {
    storeLogout()
    queryClient.clear()
    router.push('/login')
  }

  return {
    // State
    user: user || userData?.account,
    page,
    token,
    isAuthenticated,
    isLoading,

    // Mutations
    sendOtp: sendOtpMutation.mutateAsync,
    verifyOtp: verifyOtpMutation.mutateAsync,
    logout,

    // Loading states
    isSendingOtp: sendOtpMutation.isPending,
    isVerifyingOtp: verifyOtpMutation.isPending,
  }
}