// src/lib/api/endpoints/auth.api.ts
import { User } from "@/types";
import { api } from "../client";
import axios from "axios";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

export interface SendOtpRequest {
  phone?: string;
  email?: string;
}

export interface SendOtpResponse {
  verification_id: string;
  expires_at: string;
}

export interface VerifyOtpRequest {
  verification_id: string;
  code: string;
}

export interface VerifyOtpResponse {
  account: User;
  tokens: {
    access: string;
    refresh: string;
  };
}

export const authApi = {
  sendOtp: (data: SendOtpRequest) =>
    api.post<SendOtpResponse>("/auth/send-otp", data),

  verifyOtp: (data: VerifyOtpRequest) =>
    api.post<VerifyOtpResponse>("/auth/verify-otp", data),

  // Uses raw axios to bypass the auth interceptor (no stale JWT attached)
  supabaseLogin: async (data: { supabase_token: string }): Promise<VerifyOtpResponse> => {
    const response = await axios.post<VerifyOtpResponse>(
      `${API_BASE_URL}/auth/supabase`,
      data
    );
    return response.data;
  },

  getMe: () => api.get<{ account: User }>("/auth/me"),
};
