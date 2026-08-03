// src/routes/proxy.routes.ts

import { Router } from "express";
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

// Supabase Login (Google / Email magic link) - no authLimiter since Supabase token validates itself
router.post("/auth/supabase", async (req, res, next) => {
  try {
    const response = await httpClient.post(
      `${AUTH_SERVICE_URL}/api/v1/auth/supabase`,
      req.body
    );

    logInfo("Supabase login via gateway", { email: req.body.email });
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

// Create post - with token charging
router.post("/posts", authenticateToken, async (req, res, next) => {
  try {
    const accountId = req.user!.accountId;

    // Step 1: Charge tokens for the post (uses free post if available, otherwise deducts 1 token)
    let chargeResult;
    try {
      chargeResult = await tokenClient.chargePost({
        account_id: accountId
      });
      logInfo("Post charged", { 
        account_id: accountId, 
        was_free: chargeResult.was_free,
        message: chargeResult.message 
      });
    } catch (error: any) {
      // Token service error - likely insufficient balance
      logWarn("Post charge failed", { 
        account_id: accountId, 
        error: error.message 
      });
      return res.status(402).json({
        error: "Payment Required",
        message: error.message || "Insufficient tokens for post. You need 1 token or a free daily post available."
      });
    }

    // Step 2: Create the post if charging succeeded
    const response = await httpClient.post(
      `${CONTENT_SERVICE_URL}/api/v1/posts`,
      req.body,
      {
        headers: {
          Authorization: req.headers.authorization,
        },
      }
    );

    logInfo("Post created via gateway", { 
      account_id: accountId,
      was_free: chargeResult.was_free 
    });
    res.status(response.status).json(response.data);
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
router.post(
  "/posts/:postId/comments",
  authenticateToken,
  async (req, res, next) => {
    try {
      const accountId = req.user!.accountId;

      // Step 1: Charge tokens for the comment (uses free comments if available, otherwise deducts 0.5 tokens)
      let chargeResult;
      try {
        chargeResult = await tokenClient.chargeComment({
          account_id: accountId
        });
        logInfo("Comment charged", { 
          account_id: accountId, 
          was_free: chargeResult.was_free,
          message: chargeResult.message 
        });
      } catch (error: any) {
        // Token service error - likely insufficient balance
        logWarn("Comment charge failed", { 
          account_id: accountId, 
          error: error.message 
        });
        return res.status(402).json({
          error: "Payment Required",
          message: error.message || "Insufficient tokens for comment. You need 0.5 tokens or a free daily comment available."
        });
      }

      // Step 2: Create the comment if charging succeeded
      const response = await httpClient.post(
        `${CONTENT_SERVICE_URL}/api/v1/posts/${req.params.postId}/comments`,
        req.body,
        {
          headers: {
            Authorization: req.headers.authorization,
          },
        }
      );

      logInfo("Comment created via gateway", { 
        post_id: req.params.postId,
        was_free: chargeResult.was_free 
      });
      res.status(response.status).json(response.data);
    } catch (error) {
      next(error);
    }
  }
);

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
