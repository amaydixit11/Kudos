// Page/Profile Routes

import { Router } from 'express';
import pageController from '../controllers/page.controller';
import { authenticateToken, optionalAuth } from '../../middleware/auth.middleware';
import { uploadAvatar, handleUploadError } from '../../middleware/upload.middleware';

const router = Router();

// ============================================================================
// AUTHENTICATED ROUTES
// ============================================================================

// Create profile (requires auth)
router.post('/', authenticateToken, pageController.createPage.bind(pageController));

// Get own profile (requires auth)
router.get('/me', authenticateToken, pageController.getMyPage.bind(pageController));

// Update own profile (requires auth)
router.patch('/me', authenticateToken, pageController.updatePage.bind(pageController));

// Avatar management (requires auth)
router.post(
  '/me/avatar',
  authenticateToken,
  uploadAvatar,
  handleUploadError,
  pageController.uploadAvatar.bind(pageController)
);

router.delete('/me/avatar', authenticateToken, pageController.deleteAvatar.bind(pageController));

// ============================================================================
// PUBLIC ROUTES
// ============================================================================

// Check username availability (public, no auth required)
router.get('/check-username', pageController.checkUsername.bind(pageController));

// Search users (public)
router.get('/search', pageController.searchUsers.bind(pageController));

// Get profile by username (optional auth for personalized view)
router.get('/:username', optionalAuth, pageController.getPageByUsername.bind(pageController));

export default router;