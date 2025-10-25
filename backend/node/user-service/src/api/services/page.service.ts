// Page/Profile Service - Business logic for user profiles

import prisma from '../../utils/prisma';
import s3Service from '../../utils/s3';
import { 
  CreatePageInput, 
  UpdatePageInput, 
  SearchUsersQuery 
} from '../schemas/page.schema';
import { 
  isReservedUsername, 
  hasProhibitedContent,
  sanitizeDisplayName,
  sanitizeBio
} from '../../utils/validation';
import { AppError } from '../../middleware/error.middleware';
import { Buffer } from 'buffer';

export class PageService {
  /**
   * Create a new page (user profile)
   * MVP: One page per account
   */
  async createPage(accountId: string, data: CreatePageInput) {
    // Check if account exists
    const account = await prisma.account.findUnique({
      where: { id: accountId }
    });

    if (!account) {
      throw new AppError('Account not found', 404);
    }

    // Check if account already has a page
    const existingPage = await prisma.page.findFirst({
      where: { accountId }
    });

    if (existingPage) {
      throw new AppError('Account already has a profile', 409);
    }

    // Validate username
    if (isReservedUsername(data.username)) {
      throw new AppError('This username is reserved and cannot be used', 400);
    }

    // Check username availability
    const usernameExists = await prisma.page.findUnique({
      where: { username: data.username }
    });

    if (usernameExists) {
      throw new AppError('Username is already taken', 409);
    }

    // Validate bio content
    if (data.bio && hasProhibitedContent(data.bio)) {
      throw new AppError('Bio contains prohibited content (URLs, emails, or phone numbers)', 400);
    }

    // Sanitize inputs
    const sanitizedDisplayName = sanitizeDisplayName(data.display_name);
    const sanitizedBio = sanitizeBio(data.bio);

    // Create page
    const page = await prisma.page.create({
      data: {
        accountId,
        username: data.username,
        displayName: sanitizedDisplayName,
        bio: sanitizedBio,
        isPrimary: true,
        isActive: true,
      }
    });

    return this.formatPageResponse(page);
  }

  /**
   * Get page by username
   */
  async getPageByUsername(username: string, viewerAccountId?: string) {
    const page = await prisma.page.findUnique({
      where: { username: username.toLowerCase() },
      include: {
        account: {
          select: {
            createdAt: true,
            postsCreatedCount: true,
            commentsCreatedCount: true,
          }
        }
      }
    });

    if (!page || !page.isActive) {
      throw new AppError('User not found', 404);
    }

    return this.formatPageResponse(page, viewerAccountId);
  }

  /**
   * Get user's own primary page
   */
  async getMyPage(accountId: string) {
    const page = await prisma.page.findFirst({
      where: { 
        accountId,
        isPrimary: true,
        isActive: true
      },
      include: {
        account: {
          select: {
            createdAt: true,
            postsCreatedCount: true,
            commentsCreatedCount: true,
            tokenBalance: true,
            tokensEarnedLifetime: true,
            tokensSpentLifetime: true,
          }
        }
      }
    });

    if (!page) {
      throw new AppError('Profile not found. Please create a profile first.', 404);
    }

    return {
      ...this.formatPageResponse(page, accountId),
      token_balance: page.account.tokenBalance,
      tokens_earned_lifetime: parseFloat(page.account.tokensEarnedLifetime.toString()),
      tokens_spent_lifetime: parseFloat(page.account.tokensSpentLifetime.toString()),
    };
  }

  /**
   * Update page information
   */
  async updatePage(accountId: string, data: UpdatePageInput) {
    const page = await prisma.page.findFirst({
      where: { 
        accountId,
        isPrimary: true,
        isActive: true
      }
    });

    if (!page) {
      throw new AppError('Profile not found', 404);
    }

    // Validate bio content if provided
    if (data.bio && hasProhibitedContent(data.bio)) {
      throw new AppError('Bio contains prohibited content (URLs, emails, or phone numbers)', 400);
    }

    // Sanitize inputs
    const updateData: any = {};
    
    if (data.display_name) {
      updateData.displayName = sanitizeDisplayName(data.display_name);
    }
    
    if (data.bio !== undefined) {
      updateData.bio = data.bio === null ? null : sanitizeBio(data.bio);
    }

    const updatedPage = await prisma.page.update({
      where: { id: page.id },
      data: updateData
    });

    return this.formatPageResponse(updatedPage, accountId);
  }

  /**
   * Upload avatar
   */
  async uploadAvatar(accountId: string, fileBuffer: Buffer, mimeType: string) {
    const page = await prisma.page.findFirst({
      where: { 
        accountId,
        isPrimary: true,
        isActive: true
      }
    });

    if (!page) {
      throw new AppError('Profile not found', 404);
    }

    // Delete old avatar if exists
    if (page.avatarUrl) {
      await s3Service.deleteAvatar(page.avatarUrl);
    }

    // Upload new avatar
    const avatarUrl = await s3Service.uploadAvatar(fileBuffer, accountId, mimeType);

    // Update page with new avatar URL
    const updatedPage = await prisma.page.update({
      where: { id: page.id },
      data: { avatarUrl }
    });

    return this.formatPageResponse(updatedPage, accountId);
  }

  /**
   * Delete avatar
   */
  async deleteAvatar(accountId: string) {
    const page = await prisma.page.findFirst({
      where: { 
        accountId,
        isPrimary: true,
        isActive: true
      }
    });

    if (!page) {
      throw new AppError('Profile not found', 404);
    }

    if (!page.avatarUrl) {
      throw new AppError('No avatar to delete', 400);
    }

    // Delete from S3
    await s3Service.deleteAvatar(page.avatarUrl);

    // Update page
    const updatedPage = await prisma.page.update({
      where: { id: page.id },
      data: { avatarUrl: null }
    });

    return this.formatPageResponse(updatedPage, accountId);
  }

  /**
   * Check username availability
   */
  async checkUsernameAvailability(username: string) {
    const normalizedUsername = username.toLowerCase();

    // Check if reserved
    if (isReservedUsername(normalizedUsername)) {
      return {
        available: false,
        reason: 'reserved',
        message: 'This username is reserved'
      };
    }

    // Check if taken
    const exists = await prisma.page.findUnique({
      where: { username: normalizedUsername }
    });

    if (exists) {
      return {
        available: false,
        reason: 'taken',
        message: 'This username is already taken'
      };
    }

    return {
      available: true,
      message: 'Username is available'
    };
  }

  /**
   * Search users by username or display name
   */
  async searchUsers(query: SearchUsersQuery) {
    const searchTerm = query.query.toLowerCase();

    const pages = await prisma.page.findMany({
      where: {
        isActive: true,
        OR: [
          { username: { contains: searchTerm } },
          { displayName: { contains: searchTerm, mode: 'insensitive' } }
        ]
      },
      take: query.limit,
      skip: query.offset,
      orderBy: [
        { followersCount: 'desc' },
        { totalTokensEarned: 'desc' }
      ]
    });

    const total = await prisma.page.count({
      where: {
        isActive: true,
        OR: [
          { username: { contains: searchTerm } },
          { displayName: { contains: searchTerm, mode: 'insensitive' } }
        ]
      }
    });

    return {
      users: pages.map(p => this.formatPageResponse(p)),
      pagination: {
        total,
        limit: query.limit,
        offset: query.offset,
        has_more: query.offset + query.limit < total
      }
    };
  }

  /**
   * Format page response
   */
  private formatPageResponse(page: any, viewerAccountId?: string) {
    const isOwnProfile = viewerAccountId && page.accountId === viewerAccountId;

    const response: any = {
      page_id: page.id,
      username: page.username,
      display_name: page.displayName,
      bio: page.bio,
      avatar_url: page.avatarUrl,
      followers_count: page.followersCount,
      posts_count: page.postsCount,
      total_tokens_earned: parseFloat(page.totalTokensEarned.toString()),
      created_at: page.createdAt.toISOString(),
    };

    // Include account stats if available
    if (page.account) {
      response.posts_created_count = page.account.postsCreatedCount;
      response.comments_created_count = page.account.commentsCreatedCount;
      response.member_since = page.account.createdAt.toISOString();
    }

    // Include private info only for own profile
    if (isOwnProfile && page.account) {
      response.is_own_profile = true;
    }

    return response;
  }
}

export default new PageService();