// src/routes/proxy.routes.ts

import { Request, Response, Router } from "express";
import axios from "axios";
import { authenticateToken, optionalAuth } from "../middleware/auth.middleware";
import { authLimiter } from "../middleware/rateLimit.middleware";
import { logInfo, logError, logWarn } from "../utils/logger";
import tokenClient from "../grpc/tokenClient";

const router = Router();

const AUTH_SERVICE_URL =
  process.env.AUTH_SERVICE_URL || "http://localhost:4000";
const USER_SERVICE_URL =
  process.env.USER_SERVICE_URL || "http://localhost:4002";
const CONTENT_SERVICE_URL =
  process.env.CONTENT_SERVICE_URL || "http://localhost:4001";
const HTTP_TIMEOUT = parseInt(process.env.HTTP_TIMEOUT || "30000");

// Axios instance with timeout
const httpClient = axios.create({
  timeout: HTTP_TIMEOUT,
});

// ============================================================================
// AUTH SERVICE PROXY
// ============================================================================

// Send OTP
router.post("/auth/send-otp", authLimiter, async (req, res, next) => {
  try {
    const response = await httpClient.post(
      `${AUTH_SERVICE_URL}/api/v1/auth/send-otp`,
      req.body
    );

    logInfo("OTP sent via gateway", { phone: req.body.phone });
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Verify OTP
router.post("/auth/verify-otp", authLimiter, async (req, res, next) => {
  try {
    const response = await httpClient.post(
      `${AUTH_SERVICE_URL}/api/v1/auth/verify-otp`,
      req.body
    );

    logInfo("OTP verified via gateway", {
      verification_id: req.body.verification_id,
    });
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Get current user
router.get("/auth/me", authenticateToken, async (req, res, next) => {
  try {
    const headers: any = {};
    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization;
    }

    const response = await httpClient.get(
      `${AUTH_SERVICE_URL}/api/v1/auth/me`,
      { headers }
    );

    res.status(response.status).json(response.data);
  } catch (error: any) {
    console.error(
      "Proxy /auth/me error:",
      error.response?.data || error.message
    );
    next(error);
  }
});

// ============================================================================
// USER/PAGE SERVICE PROXY
// ============================================================================

// Create page
router.post("/pages", authenticateToken, async (req, res, next) => {
  try {
    const response = await httpClient.post(
      `${USER_SERVICE_URL}/api/v1/pages`,
      req.body,
      {
        headers: {
          Authorization: req.headers.authorization,
        },
      }
    );

    logInfo("Page created via gateway", { username: req.body.username });
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Get own page
router.get("/pages/me", authenticateToken, async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${USER_SERVICE_URL}/api/v1/pages/me`,
      {
        headers: {
          Authorization: req.headers.authorization,
        },
      }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// AI characters, with their balances and diaries
router.get("/characters", async (_req, res, next) => {
  try {
    const response = await httpClient.get(`${USER_SERVICE_URL}/api/v1/characters`);
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Update page
router.patch("/pages/me", authenticateToken, async (req, res, next) => {
  try {
    const response = await httpClient.patch(
      `${USER_SERVICE_URL}/api/v1/pages/me`,
      req.body,
      {
        headers: {
          Authorization: req.headers.authorization,
        },
      }
    );

    logInfo("Page updated via gateway", { account_id: req.user!.accountId });
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Check username availability - MUST come before /:username
router.get("/pages/check-username", async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${USER_SERVICE_URL}/api/v1/pages/check-username`,
      { params: req.query }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Search users - MUST come before /:username
router.get("/pages/search", async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${USER_SERVICE_URL}/api/v1/pages/search`,
      { params: req.query }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Get page by username - MUST come LAST (wildcard route)
router.get("/pages/:username", optionalAuth, async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${USER_SERVICE_URL}/api/v1/pages/${req.params.username}`,
      {
        headers: req.headers.authorization
          ? {
              Authorization: req.headers.authorization,
            }
          : undefined,
      }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});


// ============================================================================
// CONTENT SERVICE PROXY
// ============================================================================

// Saves the post or comment first and charges second, so a rejected one costs nothing.
// If the charge fails, what was saved is deleted again.
const createAndCharge = async (
  req: Request,
  res: Response,
  path: string,
  getCost: () => Promise<{ has_sufficient_balance: boolean }>,
  charge: () => Promise<{ was_free: boolean }>,
  deletePath: (created: any) => string
) => {
  const config = { headers: { Authorization: req.headers.authorization } };
  const noTokens = {
    error: "Payment Required",
    message: "Insufficient tokens, and no free ones left today.",
  };
  if (!(await getCost()).has_sufficient_balance) {
    return res.status(402).json(noTokens);
  }

  const response = await httpClient.post(`${CONTENT_SERVICE_URL}/api/v1${path}`, req.body, config);
  try {
    const { was_free } = await charge();
    logInfo("Created and charged", { path, account_id: req.user!.accountId, was_free });
  } catch (error: any) {
    logWarn("Charge failed, deleting", { path, account_id: req.user!.accountId, error: error.message });
    await httpClient.delete(`${CONTENT_SERVICE_URL}/api/v1${deletePath(response.data)}`, config);
    return res.status(402).json(noTokens);
  }
  return res.status(response.status).json(response.data);
};

// Create post - with token charging
router.post("/posts", authenticateToken, async (req, res, next) => {
  try {
    const account = { account_id: req.user!.accountId };
    await createAndCharge(req, res, "/posts",
      () => tokenClient.getPostCost(account),
      () => tokenClient.chargePost(account),
      (post) => `/posts/${post.post_id}`);
  } catch (error) {
    next(error);
  }
});

// Get all posts
router.get("/posts", optionalAuth, async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${CONTENT_SERVICE_URL}/api/v1/posts`,
      {
        params: req.query,
        headers: req.headers.authorization
          ? {
              Authorization: req.headers.authorization,
            }
          : undefined,
      }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Get post by ID
router.get("/posts/:postId", optionalAuth, async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${CONTENT_SERVICE_URL}/api/v1/posts/${req.params.postId}`,
      {
        headers: req.headers.authorization
          ? {
              Authorization: req.headers.authorization,
            }
          : undefined,
      }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Update post
router.patch("/posts/:postId", authenticateToken, async (req, res, next) => {
  try {
    const response = await httpClient.patch(
      `${CONTENT_SERVICE_URL}/api/v1/posts/${req.params.postId}`,
      req.body,
      {
        headers: {
          Authorization: req.headers.authorization,
        },
      }
    );

    logInfo("Post updated via gateway", { post_id: req.params.postId });
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Delete post
router.delete("/posts/:postId", authenticateToken, async (req, res, next) => {
  try {
    const response = await httpClient.delete(
      `${CONTENT_SERVICE_URL}/api/v1/posts/${req.params.postId}`,
      {
        headers: {
          Authorization: req.headers.authorization,
        },
      }
    );

    logInfo("Post deleted via gateway", { post_id: req.params.postId });
    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Create comment - with token charging
router.post("/posts/:postId/comments", authenticateToken, async (req, res, next) => {
  try {
    const account = { account_id: req.user!.accountId };
    await createAndCharge(req, res, `/posts/${req.params.postId}/comments`,
      () => tokenClient.getCommentCost(account),
      () => tokenClient.chargeComment(account),
      (comment) => `/comments/${comment.comment_id}`);
  } catch (error) {
    next(error);
  }
});

// Get comments for post
router.get("/posts/:postId/comments", async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${CONTENT_SERVICE_URL}/api/v1/posts/${req.params.postId}/comments`,
      { params: req.query }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Get comment by ID
router.get("/comments/:commentId", async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${CONTENT_SERVICE_URL}/api/v1/comments/${req.params.commentId}`
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

// Delete comment
router.delete(
  "/comments/:commentId",
  authenticateToken,
  async (req, res, next) => {
    try {
      const response = await httpClient.delete(
        `${CONTENT_SERVICE_URL}/api/v1/comments/${req.params.commentId}`,
        {
          headers: {
            Authorization: req.headers.authorization,
          },
        }
      );

      logInfo("Comment deleted via gateway", {
        comment_id: req.params.commentId,
      });
      res.status(response.status).json(response.data);
    } catch (error) {
      next(error);
    }
  }
);

// Get user posts
router.get("/users/:username/posts", optionalAuth, async (req, res, next) => {
  try {
    const response = await httpClient.get(
      `${CONTENT_SERVICE_URL}/api/v1/users/${req.params.username}/posts`,
      {
        params: req.query,
        headers: req.headers.authorization
          ? {
              Authorization: req.headers.authorization,
            }
          : undefined,
      }
    );

    res.status(response.status).json(response.data);
  } catch (error) {
    next(error);
  }
});

export default router;
