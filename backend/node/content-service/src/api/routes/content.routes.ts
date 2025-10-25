import { Router } from 'express';
import postController from '../controllers/post.controller';
import commentController from '../controllers/comment.controller';
import { authenticateToken, optionalAuth } from '../../middleware/auth.middleware';
import { ensureUserHasPage } from '../../middleware/page.middleware';

const router = Router();

// ============================================================================
// POST ROUTES
// ============================================================================

// Create post (requires auth)
router.post('/posts', authenticateToken, ensureUserHasPage, postController.createPost.bind(postController));

// Get all posts (optional auth - for logged in user experience)
router.get('/posts', optionalAuth, postController.getPosts.bind(postController));

// Get post by ID (optional auth)
router.get('/posts/:postId', optionalAuth, postController.getPostById.bind(postController));

// Get posts by username (optional auth)
router.get('/users/:username/posts', optionalAuth, postController.getPostsByUsername.bind(postController));

// Update post (requires auth)
router.patch('/posts/:postId', authenticateToken, postController.updatePost.bind(postController));

// Delete post (requires auth)
router.delete('/posts/:postId', authenticateToken, postController.deletePost.bind(postController));

// ============================================================================
// COMMENT ROUTES
// ============================================================================

// Create comment (requires auth)
router.post('/posts/:postId/comments', authenticateToken, commentController.createComment.bind(commentController));

// Get comments for a post (public)
router.get('/posts/:postId/comments', commentController.getCommentsByPost.bind(commentController));

// Get comment by ID (public)
router.get('/comments/:commentId', commentController.getCommentById.bind(commentController));

// Delete comment (requires auth)
router.delete('/comments/:commentId', authenticateToken, commentController.deleteComment.bind(commentController));

export default router;