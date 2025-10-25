// Zod validation schemas for page/profile operations

import { z } from 'zod';

// ============================================================================
// PAGE SCHEMAS
// ============================================================================

export const createPageSchema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be 30 characters or less')
    .regex(/^[a-z0-9_]+$/, 'Username can only contain lowercase letters, numbers, and underscores')
    .transform(val => val.toLowerCase()),
  
  display_name: z.string()
    .min(1, 'Display name is required')
    .max(100, 'Display name must be 100 characters or less')
    .trim(),
  
  bio: z.string()
    .max(500, 'Bio must be 500 characters or less')
    .trim()
    .optional(),
});

export const updatePageSchema = z.object({
  display_name: z.string()
    .min(1, 'Display name is required')
    .max(100, 'Display name must be 100 characters or less')
    .trim()
    .optional(),
  
  bio: z.string()
    .max(500, 'Bio must be 500 characters or less')
    .trim()
    .optional()
    .nullable(),
});

export const usernameParamSchema = z.object({
  username: z.string()
    .min(3)
    .max(30)
    .transform(val => val.toLowerCase()),
});

export const checkUsernameSchema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be 30 characters or less')
    .regex(/^[a-z0-9_]+$/, 'Username can only contain lowercase letters, numbers, and underscores')
    .transform(val => val.toLowerCase()),
});

export const searchUsersSchema = z.object({
  query: z.string()
    .min(1, 'Search query is required')
    .max(50, 'Search query too long'),
  
  limit: z.string()
    .optional()
    .transform(val => val ? parseInt(val, 10) : 20)
    .refine(val => val > 0 && val <= 50, 'Limit must be between 1 and 50'),
  
  offset: z.string()
    .optional()
    .transform(val => val ? parseInt(val, 10) : 0)
    .refine(val => val >= 0, 'Offset must be non-negative'),
});

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type CreatePageInput = z.infer<typeof createPageSchema>;
export type UpdatePageInput = z.infer<typeof updatePageSchema>;
export type UsernameParam = z.infer<typeof usernameParamSchema>;
export type CheckUsernameInput = z.infer<typeof checkUsernameSchema>;
export type SearchUsersQuery = z.infer<typeof searchUsersSchema>;