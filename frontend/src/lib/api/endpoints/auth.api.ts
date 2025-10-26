// src/lib/api/endpoints/auth.api.ts
import { User } from "@/types";
import { api } from "../client";

export interface SendOtpRequest {
  phone: string;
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

  getMe: () => api.get<{ account: User }>("/auth/me"),
};
