// Page/Profile Controller - HTTP request handlers

import { Request, Response, NextFunction } from 'express';
import pageService from '../services/page.service';
import {
  createPageSchema,
  updatePageSchema,
  usernameParamSchema,
  checkUsernameSchema,
  searchUsersSchema,
} from '../schemas/page.schema';

export class PageController {
  /**
   * POST /api/v1/pages
   * Create a new user profile
   */
  async createPage(req: Request, res: Response, next: NextFunction) {
    try {
      const accountId = req.user!.accountId;
      const data = createPageSchema.parse(req.body);

      const page = await pageService.createPage(accountId, data);

      res.status(201).json(page);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/pages/me
   * Get current user's profile
   */
  async getMyPage(req: Request, res: Response, next: NextFunction) {
    try {
      const accountId = req.user!.accountId;

      const page = await pageService.getMyPage(accountId);

      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/pages/:username
   * Get profile by username
   */
  async getPageByUsername(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = usernameParamSchema.parse(req.params);
      const viewerAccountId = req.user?.accountId;

      const page = await pageService.getPageByUsername(username, viewerAccountId);

      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/pages/me
   * Update current user's profile
   */
  async updatePage(req: Request, res: Response, next: NextFunction) {
    try {
      const accountId = req.user!.accountId;
      const data = updatePageSchema.parse(req.body);

      const page = await pageService.updatePage(accountId, data);

      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/pages/me/avatar
   * Upload avatar image
   */
  async uploadAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      const accountId = req.user!.accountId;

      if (!req.file) {
        return res.status(400).json({
          error: 'No file provided',
          message: 'Please upload an image file'
        });
      }

      const page = await pageService.uploadAvatar(
        accountId,
        req.file.buffer,
        req.file.mimetype
      );

      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  }

  /**
   * DELETE /api/v1/pages/me/avatar
   * Delete avatar image
   */
  async deleteAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      const accountId = req.user!.accountId;

      const page = await pageService.deleteAvatar(accountId);

      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/pages/check-username?username=johndoe
   * Check if username is available
   */
  async checkUsername(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = checkUsernameSchema.parse(req.query);

      const result = await pageService.checkUsernameAvailability(username);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/pages/search?query=john&limit=20&offset=0
   * Search for users
   */
  async searchUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const query = searchUsersSchema.parse(req.query);

      const result = await pageService.searchUsers(query);

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}

export default new PageController();