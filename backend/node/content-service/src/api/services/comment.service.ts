import prisma from '../../utils/prisma';
import { CreateCommentInput, GetCommentsQuery } from '../schemas/content.schema';

export class CommentService {
  // Create a new comment
  async createComment(postId: string, accountId: string, data: CreateCommentInput) {
    // Verify post exists and is not deleted
    const post = await prisma.post.findUnique({
      where: { id: postId }
    });

    if (!post || post.deletedAt) {
      throw new Error('Post not found');
    }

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

    // Check if parent comment exists (if specified)
    let threadDepth = 0;
    if (data.parent_comment_id) {
      const parentComment = await prisma.comment.findUnique({
        where: { id: data.parent_comment_id }
      });

      if (!parentComment || parentComment.deletedAt) {
        throw new Error('Parent comment not found');
      }

      if (parentComment.postId !== postId) {
        throw new Error('Parent comment does not belong to this post');
      }

      threadDepth = parentComment.threadDepth + 1;

      // MVP: Limit thread depth to 3 levels
      if (threadDepth > 3) {
        throw new Error('Maximum comment depth reached');
      }
    }

    // Check daily free comments
    const account = await prisma.account.findUnique({
      where: { id: accountId }
    });

    if (!account) {
      throw new Error('Account not found');
    }

    // Reset daily comments if needed
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const resetDate = new Date(account.dailyCommentsResetAt);
    resetDate.setHours(0, 0, 0, 0);

    let freeRemaining = account.dailyCommentsFreeRemaining;
    if (resetDate < today) {
      freeRemaining = 2;
      await prisma.account.update({
        where: { id: accountId },
        data: {
          dailyCommentsFreeRemaining: 2,
          dailyCommentsResetAt: today
        }
      });
    }

    // Determine if comment is free or costs tokens
    const wasFree = freeRemaining > 0;
    const tokenCost = wasFree ? 0 : 1; // MVP: 1 token per comment after free limit

    // For MVP, we'll allow all comments (token spending will be enforced later by token service)
    // Just track whether it was free or not

    // Create comment
    const comment = await prisma.comment.create({
      data: {
        content: data.content.trim(),
        postId,
        pageId: page.id,
        accountId,
        parentCommentId: data.parent_comment_id,
        threadDepth,
        wasFree,
        tokenCost,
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

    // Update counters
    await Promise.all([
      // Increment post comment count
      prisma.post.update({
        where: { id: postId },
        data: { commentsCount: { increment: 1 } }
      }),
      // Decrement free comments if used
      wasFree ? prisma.account.update({
        where: { id: accountId },
        data: { dailyCommentsFreeRemaining: { decrement: 1 } }
      }) : Promise.resolve(),
      // Increment account comment count
      prisma.account.update({
        where: { id: accountId },
        data: { commentsCreatedCount: { increment: 1 } }
      })
    ]);

    return this.formatCommentResponse(comment);
  }

  // Get comments for a post
  async getCommentsByPost(postId: string, query: GetCommentsQuery) {
    const { limit, offset } = query;

    // Verify post exists
    const post = await prisma.post.findUnique({
      where: { id: postId }
    });

    if (!post || post.deletedAt) {
      throw new Error('Post not found');
    }

    // Get top-level comments (no parent)
    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: {
          postId,
          parentCommentId: null,
          deletedAt: null,
        },
        take: limit,
        skip: offset,
        orderBy: {
          createdAt: 'asc' // Oldest first for MVP
        },
        include: {
          page: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            }
          },
          // Include direct replies (1 level deep for MVP)
          replies: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'asc' },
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
          }
        }
      }),
      prisma.comment.count({
        where: { 
          postId,
          parentCommentId: null,
          deletedAt: null 
        }
      })
    ]);

    return {
      comments: comments.map(c => ({
        ...this.formatCommentResponse(c),
        replies: c.replies.map(r => this.formatCommentResponse(r))
      })),
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + limit < total
      }
    };
  }

  // Get comment by ID
  async getCommentById(commentId: string) {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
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

    if (!comment || comment.deletedAt) {
      throw new Error('Comment not found');
    }

    return this.formatCommentResponse(comment);
  }

  // Delete comment (soft delete)
  async deleteComment(commentId: string, accountId: string) {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId }
    });

    if (!comment || comment.deletedAt) {
      throw new Error('Comment not found');
    }

    if (comment.accountId !== accountId) {
      throw new Error('You can only delete your own comments');
    }

    // Don't allow deletion if comment has received tokens
    if (parseFloat(comment.totalTokensReceived.toString()) > 0) {
      throw new Error('Cannot delete comments that have received tokens');
    }

    await prisma.comment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() }
    });

    // Decrement post comment count
    await prisma.post.update({
      where: { id: comment.postId },
      data: { commentsCount: { decrement: 1 } }
    });

    await prisma.account.update({
      where: { id: accountId },
      data: { commentsCreatedCount: { decrement: 1 } }
    });

    return { success: true, message: 'Comment deleted successfully' };
  }

  // Format comment response
  private formatCommentResponse(comment: any) {
    return {
      comment_id: comment.id,
      content: comment.content,
      total_tokens_received: parseFloat(comment.totalTokensReceived),
      unique_spenders_count: comment.uniqueSpendersCount,
      thread_depth: comment.threadDepth,
      parent_comment_id: comment.parentCommentId,
      was_free: comment.wasFree,
      token_cost: parseFloat(comment.tokenCost),
      created_at: comment.createdAt.toISOString(),
      author: {
        page_id: comment.page.id,
        username: comment.page.username,
        display_name: comment.page.displayName,
        avatar_url: comment.page.avatarUrl,
      }
    };
  }
}

export default new CommentService();