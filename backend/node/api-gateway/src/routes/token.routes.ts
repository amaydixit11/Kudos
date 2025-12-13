// src/routes/token.routes.ts

import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.middleware';
import { validateBody, validateQuery } from '../middleware/validation.middleware';
import { tokenSpendLimiter } from '../middleware/rateLimit.middleware';
import tokenClient from '../grpc/tokenClient';
import { z } from 'zod';
import { logInfo } from '../utils/logger';

const router = Router();

// Validation schemas
const spendTokensSchema = z.object({
  page_id: z.string().uuid().optional(),
  target_type: z.enum(['post', 'comment']),
  target_id: z.string().uuid(),
  amount: z.number().min(0.01).max(1000)
});

const unlikeSchema = z.object({
  transaction_id: z.string().uuid()
});

const transactionHistorySchema = z.object({
  limit: z.string().optional().transform(val => val ? parseInt(val) : 20),
  offset: z.string().optional().transform(val => val ? parseInt(val) : 0)
});

// ============================================================================
// TOKEN ROUTES
// ============================================================================

// Spend tokens on post/comment
router.post(
  '/spend',
  authenticateToken,
  tokenSpendLimiter,
  validateBody(spendTokensSchema),
  async (req, res, next) => {
    try {
      const { target_type, target_id, amount, page_id } = req.body;
      const accountId = req.user!.accountId;

      const result = await tokenClient.spendTokens({
        account_id: accountId,
        page_id,
        target_type,
        target_id,
        amount
      });

      logInfo('Token spend via gateway', {
        account_id: accountId,
        target_type,
        amount,
        transaction_id: result.transaction_id
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Unlike content (refund tokens)
router.post(
  '/unlike',
  authenticateToken,
  validateBody(unlikeSchema),
  async (req, res, next) => {
    try {
      const { transaction_id } = req.body;
      const accountId = req.user!.accountId;

      const result = await tokenClient.unlikeContent({
        account_id: accountId,
        transaction_id
      });

      logInfo('Unlike via gateway', {
        account_id: accountId,
        transaction_id,
        refunded: result.tokens_refunded
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get balance
router.get(
  '/balance',
  authenticateToken,
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;

      const result = await tokenClient.getBalance({
        account_id: accountId
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get transaction history
router.get(
  '/transactions',
  authenticateToken,
  validateQuery(transactionHistorySchema),
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await tokenClient.getTransactionHistory({
        account_id: accountId,
        limit,
        offset
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get comment cost
router.get(
  '/comment-cost',
  authenticateToken,
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;

      const result = await tokenClient.getCommentCost({
        account_id: accountId
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Charge for comment (internal use by content service)
router.post(
  '/charge-comment',
  authenticateToken,
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;

      const result = await tokenClient.chargeComment({
        account_id: accountId
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get post cost
router.get(
  '/post-cost',
  authenticateToken,
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;

      const result = await tokenClient.getPostCost({
        account_id: accountId
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Charge for post (internal use by proxy)
router.post(
  '/charge-post',
  authenticateToken,
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;

      const result = await tokenClient.chargePost({
        account_id: accountId
      });

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;