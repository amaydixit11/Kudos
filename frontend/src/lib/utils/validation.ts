// src/lib/utils/validation.ts
import { USERNAME_REGEX, PHONE_REGEX, CONTENT_LIMITS } from "@/types";

/**
 * Validate username format
 */
export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

/**
 * Validate phone number format
 */
export function isValidPhone(phone: string): boolean {
  return PHONE_REGEX.test(phone);
}

/**
 * Validate post content
 */
export function validatePostContent(content: string): string | null {
  const trimmed = content.trim();

  if (trimmed.length < CONTENT_LIMITS.POST_MIN) {
    return "Post cannot be empty";
  }

  if (trimmed.length > CONTENT_LIMITS.POST_MAX) {
    return `Post must be ${CONTENT_LIMITS.POST_MAX} characters or less`;
  }

  return null;
}

/**
 * Validate comment content
 */
export function validateCommentContent(content: string): string | null {
  const trimmed = content.trim();

  if (trimmed.length < CONTENT_LIMITS.COMMENT_MIN) {
    return "Comment cannot be empty";
  }

  if (trimmed.length > CONTENT_LIMITS.COMMENT_MAX) {
    return `Comment must be ${CONTENT_LIMITS.COMMENT_MAX} characters or less`;
  }

  return null;
}

/**
 * Validate bio
 */
export function validateBio(bio: string): string | null {
  if (bio.length > CONTENT_LIMITS.BIO_MAX) {
    return `Bio must be ${CONTENT_LIMITS.BIO_MAX} characters or less`;
  }

  // Check for prohibited content
  const urlRegex = /https?:\/\//i;
  const emailRegex = /\S+@\S+\.\S+/;
  const phoneRegex = /\d{3}[-.]?\d{3}[-.]?\d{4}/;

  if (urlRegex.test(bio) || emailRegex.test(bio) || phoneRegex.test(bio)) {
    return "Bio cannot contain URLs, emails, or phone numbers";
  }

  return null;
}

/**
 * Validate display name
 */
export function validateDisplayName(name: string): string | null {
  const trimmed = name.trim();

  if (trimmed.length < 1) {
    return "Display name is required";
  }

  if (trimmed.length > CONTENT_LIMITS.DISPLAY_NAME_MAX) {
    return `Display name must be ${CONTENT_LIMITS.DISPLAY_NAME_MAX} characters or less`;
  }

  return null;
}

/**
 * Validate token amount
 */
export function validateTokenAmount(
  amount: number,
  balance: number
): string | null {
  if (amount <= 0) {
    return "Amount must be greater than 0";
  }

  if (amount > 1000) {
    return "Maximum 1000 tokens per transaction";
  }

  if (amount > balance) {
    return `Insufficient balance. You have ${balance.toFixed(2)} tokens`;
  }

  return null;
}

/**
 * Sanitize username (lowercase, remove invalid chars)
 */
export function sanitizeUsername(username: string): string {
  return username
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 30);
}

/**
 * Check if string contains only whitespace
 */
export function isWhitespace(str: string): boolean {
  return str.trim().length === 0;
}
