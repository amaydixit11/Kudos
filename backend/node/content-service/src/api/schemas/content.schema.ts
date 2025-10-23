import { z } from 'zod';

// ============================================================================
// POST SCHEMAS
// ============================================================================

export const createPostSchema = z.object({
  content: z.string()
    .min(1, 'Post content is required')
    .max(2000, 'Post content must be 2000 characters or less')
    .trim(),
});

export const updatePostSchema = z.object({
  content: z.string()
    .min(1, 'Post content is required')
    .max(2000, 'Post content must be 2000 characters or less')
    .trim(),
});

export const getPostsQuerySchema = z.object({
  limit: z.string()
    .optional()
    .transform(val => val ? parseInt(val, 10) : 20)
    .refine(val => val > 0 && val <= 100, 'Limit must be between 1 and 100'),
  offset: z.string()
    .optional()
    .transform(val => val ? parseInt(val, 10) : 0)
    .refine(val => val >= 0, 'Offset must be non-negative'),
  sort_by: z.enum(['created_at', 'tokens', 'comments'])
    .optional()
    .default('created_at'),
});

export const postIdParamSchema = z.object({
  postId: z.string().uuid('Invalid post ID'),
});

// ============================================================================
// COMMENT SCHEMAS
// ============================================================================

export const createCommentSchema = z.object({
  content: z.string()
    .min(1, 'Comment content is required')
    .max(1000, 'Comment content must be 1000 characters or less')
    .trim(),
  parent_comment_id: z.string().uuid().optional(),
});

export const getCommentsQuerySchema = z.object({
  limit: z.string()
    .optional()
    .transform(val => val ? parseInt(val, 10) : 50)
    .refine(val => val > 0 && val <= 100, 'Limit must be between 1 and 100'),
  offset: z.string()
    .optional()
    .transform(val => val ? parseInt(val, 10) : 0)
    .refine(val => val >= 0, 'Offset must be non-negative'),
});

export const commentIdParamSchema = z.object({
  commentId: z.string().uuid('Invalid comment ID'),
});

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type GetPostsQuery = z.infer<typeof getPostsQuerySchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type GetCommentsQuery = z.infer<typeof getCommentsQuerySchema>;