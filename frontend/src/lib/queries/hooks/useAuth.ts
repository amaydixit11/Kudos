// src/lib/queries/hooks/useAuth.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryClient";
import { useRouter } from "next/navigation";
import {
  authApi,
  SendOtpRequest,
  VerifyOtpRequest,
} from "@/lib/api/endpoints/auth.api";
import { useAuthStore } from "@/lib/stores/auth.store";
import { useEffect } from "react";

export function useAuth() {
  const {
    token,
    user,
    page,
    isAuthenticated,
    setAuth,
    logout: storeLogout,
    setLoading,
  } = useAuthStore();
  const router = useRouter();
  const queryClient = useQueryClient();

  // Get current user - ONLY when we have a token but loading is true
  const { data: userData, isLoading: isLoadingUser } = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: authApi.getMe,
    enabled: !!token && !user, // Only fetch if we have token but no user
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  // Update user data when fetched
  useEffect(() => {
    if (userData?.account && token) {
      setAuth(token, userData.account);
    }
  }, [userData, token]);

  // Set loading to false when we have determined auth state
  useEffect(() => {
    if (token && user) {
      setLoading(false);
    } else if (!token) {
      setLoading(false);
    }
  }, [token, user, setLoading]);

  // Send OTP mutation
  const sendOtpMutation = useMutation({
    mutationFn: (data: SendOtpRequest) => authApi.sendOtp(data),
  });

  // Verify OTP mutation
  const verifyOtpMutation = useMutation({
    mutationFn: (data: VerifyOtpRequest) => authApi.verifyOtp(data),
    onSuccess: (response) => {
      console.log(response);
      const { account, tokens } = response;
      setAuth(tokens.access, account);
      queryClient.setQueryData(queryKeys.auth.me, { account });
    },
  });

  // Logout function
  const logout = () => {
    storeLogout();
    queryClient.clear();
    router.push("/login");
  };

  return {
    // State
    user: user || userData?.account,
    page,
    token,
    isAuthenticated: !!token && !!user,
    isLoading: isLoadingUser || (!!token && !user),

    // Mutations
    sendOtp: sendOtpMutation.mutateAsync,
    verifyOtp: verifyOtpMutation.mutateAsync,
    logout,

    // Loading states
    isSendingOtp: sendOtpMutation.isPending,
    isVerifyingOtp: verifyOtpMutation.isPending,

    // Expose setAuth for manual state updates
    setAuth,
  };
}
