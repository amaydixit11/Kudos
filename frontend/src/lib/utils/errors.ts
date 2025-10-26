// src/lib/utils/errors.ts

/**
 * Extract user-friendly error message
 */
export function getErrorMessage(error: any): string {
  if (typeof error === "string") return error;

  if (error?.message) return error.message;

  if (error?.response?.data?.message) return error.response.data.message;

  return "An unexpected error occurred";
}

/**
 * Check if error is network error
 */
export function isNetworkError(error: any): boolean {
  return (
    error?.message === "Network Error" ||
    error?.code === "ECONNABORTED" ||
    error?.code === "NETWORK_ERROR"
  );
}

/**
 * Check if error is authentication error
 */
export function isAuthError(error: any): boolean {
  return error?.statusCode === 401 || error?.code === "UNAUTHORIZED";
}

/**
 * Format validation errors
 */
export function formatValidationErrors(errors: any[]): string {
  if (!errors || errors.length === 0) return "Validation failed";

  return errors.map((err) => `${err.field}: ${err.message}`).join(", ");
}
