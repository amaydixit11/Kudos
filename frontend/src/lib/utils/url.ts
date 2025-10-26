// src/lib/utils/url.ts

/**
 * Build URL with query parameters
 */
export function buildUrl(base: string, params?: Record<string, any>): string {
  if (!params) return base;

  const query = Object.entries(params)
    .filter(([_, value]) => value !== undefined && value !== null)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(value)}`
    )
    .join("&");

  return query ? `${base}?${query}` : base;
}

/**
 * Get user profile URL
 */
export function getUserProfileUrl(username: string): string {
  return `/user/${username}`;
}

/**
 * Get post URL
 */
export function getPostUrl(postId: string): string {
  return `/post/${postId}`;
}

/**
 * Extract username from URL
 */
export function extractUsernameFromUrl(url: string): string | null {
  const match = url.match(/\/user\/([^\/]+)/);
  return match ? match[1] : null;
}

/**
 * Extract post ID from URL
 */
export function extractPostIdFromUrl(url: string): string | null {
  const match = url.match(/\/post\/([^\/]+)/);
  return match ? match[1] : null;
}
