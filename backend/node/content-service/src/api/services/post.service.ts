import prisma from '../../utils/prisma';
import { CreatePostInput, UpdatePostInput, GetPostsQuery } from '../schemas/content.schema';
import crypto from 'crypto';

export class PostService {
  // Create a new post
  async createPost(accountId: string, data: CreatePostInput) {
    // Get user's primary page
    const page = await prisma.page.findFirst({
      where: { 
        accountId,
        isPrimary: true,
        isActive: true
      }
    });

    if (!page) {
      throw new Error('User has no active page. Please create a profile first.');
    }

    // Generate content hash for duplicate detection
    const contentHash = crypto
      .createHash('sha256')
      .update(data.content.toLowerCase().trim())
      .digest('hex');

    // Check for duplicate post (same content from same user in last 5 minutes)
    const recentDuplicate = await prisma.post.findFirst({
      where: {
        pageId: page.id,
        contentHash,
        deletedAt: null,
        createdAt: {
          gte: new Date(Date.now() - 5 * 60 * 1000) // Last 5 minutes
        }
      }
    });

    if (recentDuplicate) {
      throw new Error('You just posted this content. Please wait before posting again.');
    }

    // Create post
    const post = await prisma.post.create({
      data: {
        content: data.content.trim(),
        contentHash,
        pageId: page.id,
        accountId,
        queueLevel: 0, // Start in Queue 0 (hot feed)
        visibilityScore: 0,
        engagementVelocity: 0,
      },
      include: {
        page: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          }
        }
      }
    });

    // Increment post count
    await prisma.page.update({
      where: { id: page.id },
      data: { postsCount: { increment: 1 } }
    });

    await prisma.account.update({
      where: { id: accountId },
      data: { postsCreatedCount: { increment: 1 } }
    });

    return this.formatPostResponse(post);
  }

  // Get post by ID
  async getPostById(postId: string, viewerAccountId?: string) {
    const post = await prisma.post.findUnique({
      where: { 
        id: postId,
      },
      include: {
        page: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          }
        }
      }
    });

    if (!post || post.deletedAt) {
      throw new Error('Post not found');
    }

    // Increment view count (async, don't wait)
    prisma.post.update({
      where: { id: postId },
      data: { viewsCount: { increment: 1 } }
    }).catch(err => console.error('Failed to increment view count:', err));

    return this.formatPostResponse(post);
  }

  // Get multiple posts (feed)
  async getPosts(query: GetPostsQuery, viewerAccountId?: string) {
    const { limit, offset, sort_by } = query;

    // Build order by clause
    let orderBy: any = { createdAt: 'desc' };
    if (sort_by === 'tokens') {
      orderBy = { totalTokensReceived: 'desc' };
    } else if (sort_by === 'comments') {
      orderBy = { commentsCount: 'desc' };
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: {
          deletedAt: null,
        },
        take: limit,
        skip: offset,
        orderBy,
        include: {
          page: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            }
          }
        }
      }),
      prisma.post.count({
        where: { deletedAt: null }
      })
    ]);

    return {
      posts: posts.map(p => this.formatPostResponse(p)),
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + limit < total
      }
    };
  }

  // Get posts by user
  async getPostsByUsername(username: string, query: GetPostsQuery) {
    const { limit, offset, sort_by } = query;

    const page = await prisma.page.findUnique({
      where: { username }
    });

    if (!page) {
      throw new Error('User not found');
    }

    let orderBy: any = { createdAt: 'desc' };
    if (sort_by === 'tokens') {
      orderBy = { totalTokensReceived: 'desc' };
    } else if (sort_by === 'comments') {
      orderBy = { commentsCount: 'desc' };
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: {
          pageId: page.id,
          deletedAt: null,
        },
        take: limit,
        skip: offset,
        orderBy,
        include: {
          page: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            }
          }
        }
      }),
      prisma.post.count({
        where: { 
          pageId: page.id,
          deletedAt: null 
        }
      })
    ]);

    return {
      posts: posts.map(p => this.formatPostResponse(p)),
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + limit < total
      }
    };
  }

  // Update post
  async updatePost(postId: string, accountId: string, data: UpdatePostInput) {
    const post = await prisma.post.findUnique({
      where: { id: postId },
      include: { page: true }
    });

    if (!post || post.deletedAt) {
      throw new Error('Post not found');
    }

    if (post.accountId !== accountId) {
      throw new Error('You can only edit your own posts');
    }

    // Don't allow editing if content has received tokens
    if (parseFloat(post.totalTokensReceived.toString()) > 0) {
      throw new Error('Cannot edit posts that have received tokens');
    }

    const updated = await prisma.post.update({
      where: { id: postId },
      data: {
        content: data.content.trim(),
        isEdited: true,
        editedAt: new Date(),
      },
      include: {
        page: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          }
        }
      }
    });

    return this.formatPostResponse(updated);
  }

  // Delete post (soft delete)
  async deletePost(postId: string, accountId: string) {
    const post = await prisma.post.findUnique({
      where: { id: postId }
    });

    if (!post || post.deletedAt) {
      throw new Error('Post not found');
    }

    if (post.accountId !== accountId) {
      throw new Error('You can only delete your own posts');
    }

    // Don't allow deletion if content has received tokens
    if (parseFloat(post.totalTokensReceived.toString()) > 0) {
      throw new Error('Cannot delete posts that have received tokens');
    }

    await prisma.post.update({
      where: { id: postId },
      data: { deletedAt: new Date() }
    });

    // Decrement counters
    await prisma.page.update({
      where: { id: post.pageId },
      data: { postsCount: { decrement: 1 } }
    });

    await prisma.account.update({
      where: { id: accountId },
      data: { postsCreatedCount: { decrement: 1 } }
    });

    return { success: true, message: 'Post deleted successfully' };
  }

  // Format post response
  private formatPostResponse(post: any) {
    return {
      post_id: post.id,
      content: post.content,
      total_tokens_received: parseFloat(post.totalTokensReceived),
      unique_spenders_count: post.uniqueSpendersCount,
      comments_count: post.commentsCount,
      views_count: Number(post.viewsCount),
      queue_level: post.queueLevel,
      visibility_score: parseFloat(post.visibilityScore),
      is_edited: post.isEdited,
      edited_at: post.editedAt?.toISOString(),
      created_at: post.createdAt.toISOString(),
      updated_at: post.updatedAt.toISOString(),
      author: {
        page_id: post.page.id,
        username: post.page.username,
        display_name: post.page.displayName,
        avatar_url: post.page.avatarUrl,
      }
    };
  }
}

export default new PostService();