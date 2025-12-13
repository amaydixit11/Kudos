// src/lib/api/client.ts
import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosError,
  InternalAxiosRequestConfig,
} from "axios";
import { useAuthStore } from "../stores/auth.store";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
const REQUEST_TIMEOUT = 30000;

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor - attach token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const { token } = useAuthStore.getState();

    console.log("🔐 API Request:", config.url, "| Token:", token ? "EXISTS" : "MISSING");

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);


// Response interceptor - handle errors globally
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const { logout } = useAuthStore.getState();

    // Handle 401 - unauthorized
    if (error.response?.status === 401) {
      // Only redirect if not already on auth pages
      const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
      const isAuthPage = currentPath.startsWith("/login") || currentPath.startsWith("/onboarding");
      
      if (!isAuthPage) {
        logout();
        window.location.href = "/login";
      }
      
      return Promise.reject(
        new ApiError(
          "Session expired. Please log in again.",
          401,
          "UNAUTHORIZED"
        )
      );
    }


    // Handle 403 - forbidden
    if (error.response?.status === 403) {
      return Promise.reject(
        new ApiError(
          error.response.data?.message ||
            "You do not have permission to perform this action.",
          403,
          "FORBIDDEN"
        )
      );
    }

    // Handle 404 - not found
    if (error.response?.status === 404) {
      return Promise.reject(
        new ApiError(
          error.response.data?.message || "Resource not found.",
          404,
          "NOT_FOUND"
        )
      );
    }

    // Handle 409 - conflict
    if (error.response?.status === 409) {
      return Promise.reject(
        new ApiError(
          error.response.data?.message || "Resource already exists.",
          409,
          "CONFLICT"
        )
      );
    }

    // Handle 429 - rate limit
    if (error.response?.status === 429) {
      return Promise.reject(
        new ApiError("Too many requests. Please slow down.", 429, "RATE_LIMIT")
      );
    }

    // Handle 500+ - server errors
    if (error.response?.status && error.response.status >= 500) {
      return Promise.reject(
        new ApiError(
          "Server error. Please try again later.",
          error.response.status,
          "SERVER_ERROR"
        )
      );
    }

    // Handle network errors
    if (error.message === "Network Error") {
      return Promise.reject(
        new ApiError(
          "Network error. Please check your connection.",
          0,
          "NETWORK_ERROR"
        )
      );
    }

    // Handle timeout
    if (error.code === "ECONNABORTED") {
      return Promise.reject(
        new ApiError("Request timeout. Please try again.", 0, "TIMEOUT")
      );
    }

    // Default error
    return Promise.reject(
      new ApiError(
        error.response?.data?.message || "An unexpected error occurred.",
        error.response?.status || 500,
        "UNKNOWN_ERROR"
      )
    );
  }
);

// Custom error class
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public code: string,
    public details?: any
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// API response types
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success?: boolean;
}

export interface ApiErrorResponse {
  error: string;
  message: string;
  details?: any;
  code?: string;
}

// Generic request function with better typing
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.request<ApiResponse<T>>(config);
  return response.data.data || (response.data as T);
}

// Convenience methods
export const api = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: "GET", url }),

  post: <T>(url: string, data?: any, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: "POST", url, data }),

  put: <T>(url: string, data?: any, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: "PUT", url, data }),

  patch: <T>(url: string, data?: any, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: "PATCH", url, data }),

  delete: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: "DELETE", url }),
};