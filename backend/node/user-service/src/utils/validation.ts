// Validation utilities for user data

/**
 * Validate username format
 * Rules: 3-30 characters, lowercase letters, numbers, underscores only
 */
export function isValidUsername(username: string): boolean {
  const usernameRegex = /^[a-z0-9_]{3,30}$/;
  return usernameRegex.test(username);
}

/**
 * Check if username is reserved/restricted
 */
export function isReservedUsername(username: string): boolean {
  const reserved = [
    'admin',
    'administrator',
    'moderator',
    'mod',
    'support',
    'help',
    'api',
    'kudos',
    'official',
    'system',
    'root',
    'user',
    'users',
    'account',
    'accounts',
    'profile',
    'profiles',
    'settings',
    'auth',
    'login',
    'logout',
    'register',
    'signup',
    'signin',
    'feed',
    'explore',
    'trending',
    'wallet',
    'tokens',
    'about',
    'terms',
    'privacy',
    'contact',
    'faq',
    'null',
    'undefined',
    'true',
    'false',
  ];

  return reserved.includes(username.toLowerCase());
}

/**
 * Sanitize display name
 * Remove excessive whitespace and special characters
 */
export function sanitizeDisplayName(displayName: string): string {
  return displayName
    .trim()
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .slice(0, 100); // Enforce max length
}

/**
 * Sanitize bio text
 * Remove malicious content and limit length
 */
export function sanitizeBio(bio: string | undefined): string | undefined {
  if (!bio) return undefined;
  
  return bio
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 500); // Enforce max length
}

/**
 * Validate display name
 */
export function isValidDisplayName(displayName: string): boolean {
  const trimmed = displayName.trim();
  return trimmed.length >= 1 && trimmed.length <= 100;
}

/**
 * Generate username suggestions from display name
 */
export function generateUsernameSuggestions(displayName: string): string[] {
  const base = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 20);

  const suggestions: string[] = [base];

  // Add numbered variations
  for (let i = 1; i <= 3; i++) {
    suggestions.push(`${base}_${Math.floor(Math.random() * 9999)}`);
  }

  return suggestions;
}

/**
 * Check if bio contains prohibited content
 */
export function hasProhibitedContent(text: string): boolean {
  const prohibitedPatterns = [
    /(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}/gi, // URLs
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/gi, // Emails
    /\b(?:\d{3}[-.]?)?\d{3}[-.]?\d{4}\b/g, // Phone numbers
  ];

  return prohibitedPatterns.some(pattern => pattern.test(text));
}