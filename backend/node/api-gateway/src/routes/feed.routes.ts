// src/routes/feed.routes.ts

import { Router } from 'express';
import { authenticateToken, optionalAuth } from '../middleware/auth.middleware';
import { validateQuery } from '../middleware/validation.middleware';
import feedClient from '../grpc/feedClient';
import { z } from 'zod';
import { logInfo } from '../utils/logger';
import { FeedResponse } from '../types';

const router = Router();

// Posts elsewhere in the API carry an author object; the feed service sends flat fields.
const withAuthors = (feed: FeedResponse) => ({
  ...feed,
  posts: feed.posts.map((post) => ({
    ...post,
    author: {
      page_id: post.page_id,
      username: post.username,
      display_name: post.display_name,
      avatar_url: post.avatar_url || null
    }
  }))
});

// Validation schemas
const feedQuerySchema = z.object({
  limit: z.string().optional().transform(val => val ? parseInt(val) : 20),
  offset: z.string().optional().transform(val => val ? parseInt(val) : 0),
  queue_levels: z.string().optional().transform(val => 
    val ? val.split(',').map(Number) : [0, 1]
  ),
  sort_by: z.enum(['visibility_score', 'created_at', 'tokens']).optional()
});

const personalizedFeedSchema = z.object({
  limit: z.string().optional().transform(val => val ? parseInt(val) : 20),
  offset: z.string().optional().transform(val => val ? parseInt(val) : 0),
  min_tokens: z.string().optional().transform(val => val ? parseFloat(val) : undefined),
  max_queue_level: z.string().optional().transform(val => val ? parseInt(val) : undefined)
});

const trendingSchema = z.object({
  time_window: z.enum(['hour', 'day', 'week']).optional().default('day'),
  limit: z.string().optional().transform(val => val ? parseInt(val) : 20)
});

// ============================================================================
// FEED ROUTES
// ============================================================================

// Get global feed (hot content)
router.get(
  '/global',
  optionalAuth,
  validateQuery(feedQuerySchema),
  async (req, res, next) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const queueLevels = req.query.queue_levels 
        ? (req.query.queue_levels as string).split(',').map(Number)
        : [0, 1];
      const sortBy = req.query.sort_by as 'visibility_score' | 'created_at' | 'tokens' | undefined;

      const result = await feedClient.getGlobalFeed({
        account_id: req.user?.accountId,
        limit,
        offset,
        queue_levels: queueLevels,
        sort_by: sortBy
      });

      logInfo('Global feed retrieved via gateway', {
        posts_count: result.posts.length,
        queue_levels: queueLevels,
        authenticated: !!req.user
      });

      res.status(200).json(withAuthors(result));
    } catch (error) {
      next(error);
    }
  }
);

// Get personalized feed (requires auth)
router.get(
  '/personalized',
  authenticateToken,
  validateQuery(personalizedFeedSchema),
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const minTokens = req.query.min_tokens ? parseFloat(req.query.min_tokens as string) : undefined;
      const maxQueueLevel = req.query.max_queue_level ? parseInt(req.query.max_queue_level as string) : undefined;

      const result = await feedClient.getPersonalizedFeed({
        account_id: accountId,
        limit,
        offset,
        preferences: {
          min_tokens: minTokens,
          max_queue_level: maxQueueLevel
        }
      });

      logInfo('Personalized feed retrieved via gateway', {
        account_id: accountId,
        posts_count: result.posts.length
      });

      res.status(200).json(withAuthors(result));
    } catch (error) {
      next(error);
    }
  }
);

// Get trending posts
router.get(
  '/trending',
  optionalAuth,
  validateQuery(trendingSchema),
  async (req, res, next) => {
    try {
      const timeWindow = req.query.time_window as 'hour' | 'day' | 'week' || 'day';
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await feedClient.getTrendingPosts({
        time_window: timeWindow,
        limit
      });

      logInfo('Trending posts retrieved via gateway', {
        time_window: timeWindow,
        posts_count: result.posts.length
      });

      res.status(200).json(withAuthors(result));
    } catch (error) {
      next(error);
    }
  }
);

export default router;