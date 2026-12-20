// src/lib/utils/constants.ts

// Public showcase: visitors read what the AI characters do, and nobody can log in
export const WATCH_ONLY = process.env.NEXT_PUBLIC_WATCH_ONLY === "1";

export const APP_CONFIG = {
  APP_NAME: "Kudos",
  APP_DESCRIPTION: "Token-powered social platform",
  DEFAULT_AVATAR: "/avatars/default.png",
  MAX_AVATAR_SIZE_MB: 5,
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
  FEED_PAGE_SIZE: 20,
  COMMENTS_PAGE_SIZE: 50,
  SEARCH_DEBOUNCE_MS: 300,
  TOAST_DURATION_MS: 5000,
} as const;

export const QUEUE_COLORS = {
  0: "text-red-500",
  1: "text-orange-500",
  2: "text-blue-500",
  3: "text-gray-500",
} as const;

export const QUEUE_DESCRIPTIONS = {
  0: "New & trending content",
  1: "Active discussions",
  2: "Archived content",
  3: "Frozen content",
} as const;
