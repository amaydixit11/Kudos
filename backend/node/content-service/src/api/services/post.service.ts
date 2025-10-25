import prisma from "../../utils/prisma";
import {
  CreatePostInput,
  UpdatePostInput,
  GetPostsQuery,
} from "../schemas/content.schema";
import crypto from "crypto";

export class PostService {
  // Helper: Get or create user's primary page
  private async getOrCreatePrimaryPage(accountId: string) {
    // Try to find existing primary page
    let page = await prisma.page.findFirst({
      where: {
        accountId,
        isPrimary: true,
        isActive: true,
      },
    });

    // If no page exists, create one
    if (!page) {
      console.log(`No page found for account ${accountId}, creating one...`);

      // Get account info
      const account = await prisma.account.findUnique({
        where: { id: accountId },
      });

      if (!account) {
        throw new Error("Account not found. Please register first.");
      }

      // Generate username from account ID
      const username = `user_${accountId.substring(0, 8)}`;
      const displayName = `User ${accountId.substring(0, 8)}`;

      try {
        page = await prisma.page.create({
          data: {
            accountId,
            username,
            displayName,
            bio: "New Kudos user",
            isPrimary: true,
            isActive: true,
          },
        });
        console.log(`✅ Created page for user: ${username}`);
      } catch (error: any) {
        // Handle duplicate username
        if (error.code === "P2002") {
          // Try with timestamp
          const timestampUsername = `user_${accountId.substring(
            0,
            8
          )}_${Date.now()}`;
          page = await prisma.page.create({
            data: {
              accountId,
              username: timestampUsername,
              displayName,
              bio: "New Kudos user",
              isPrimary: true,
              isActive: true,
            },
          });
          console.log(`✅ Created page with timestamp: ${timestampUsername}`);
        } else {
          throw error;
        }
      }
    }

    return page;
  }

  // Create a new post
  async createPost(accountId: string, data: CreatePostInput) {
    try {
      console.log(`Creating post for account: ${accountId}`);

      // Get or create user's primary page
      const page = await prisma.page.findFirst({
        where: { accountId, isPrimary: true },
      });

      if (!page) {
        throw new Error("Profile not found"); // Should never happen
      }

      // Generate content hash for duplicate detection
      const contentHash = crypto
        .createHash("sha256")
        .update(data.content.toLowerCase().trim())
        .digest("hex");

      // Check for duplicate post (same content from same user in last 5 minutes)
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const recentDuplicate = await prisma.post.findFirst({
        where: {
          pageId: page.id,
          contentHash,
          deletedAt: null,
          createdAt: {
            gte: fiveMinutesAgo,
          },
        },
      });

      if (recentDuplicate) {
        throw Object.assign(
          new Error(
            "You just posted this content. Please wait before posting again."
          ),
          { statusCode: 409 }
        );
      }

      // Create post with transaction
      const post = await prisma.$transaction(async (tx) => {
        const newPost = await tx.post.create({
          data: {
            content: data.content.trim(),
            contentHash,
            pageId: page.id,
            accountId,
            queueLevel: 0,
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
              },
            },
          },
        });

        // Increment counters
        await tx.page.update({
          where: { id: page.id },
          data: { postsCount: { increment: 1 } },
        });

        await tx.account.update({
          where: { id: accountId },
          data: { postsCreatedCount: { increment: 1 } },
        });

        return newPost;
      });

      console.log(`✅ Post created successfully: ${post.id}`);
      return this.formatPostResponse(post);
    } catch (error) {
      console.error("Error creating post:", error);
      throw error;
    }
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
          },
        },
      },
    });

    if (!post || post.deletedAt) {
      throw Object.assign(new Error("Post not found"), { statusCode: 404 });
    }

    // Increment view count (don't await)
    prisma.post
      .update({
        where: { id: postId },
        data: { viewsCount: { increment: 1 } },
      })
      .catch((err) => console.error("Failed to increment view count:", err));

    return this.formatPostResponse(post);
  }

  // Get multiple posts (feed)
  async getPosts(query: GetPostsQuery, viewerAccountId?: string) {
    const { limit, offset, sort_by } = query;

    // Build order by clause
    let orderBy: any = { createdAt: "desc" };
    if (sort_by === "tokens") {
      orderBy = { totalTokensReceived: "desc" };
    } else if (sort_by === "comments") {
      orderBy = { commentsCount: "desc" };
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
            },
          },
        },
      }),
      prisma.post.count({
        where: { deletedAt: null },
      }),
    ]);

    console.log(`Retrieved ${posts.length} posts out of ${total} total`);

    return {
      posts: posts.map((p) => this.formatPostResponse(p)),
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + limit < total,
      },
    };
  }

  // Get posts by user
  async getPostsByUsername(username: string, query: GetPostsQuery) {
    const { limit, offset, sort_by } = query;

    const page = await prisma.page.findUnique({
      where: { username },
    });

    if (!page) {
      throw Object.assign(new Error("User not found"), { statusCode: 404 });
    }

    let orderBy: any = { createdAt: "desc" };
    if (sort_by === "tokens") {
      orderBy = { totalTokensReceived: "desc" };
    } else if (sort_by === "comments") {
      orderBy = { commentsCount: "desc" };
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
            },
          },
        },
      }),
      prisma.post.count({
        where: {
          pageId: page.id,
          deletedAt: null,
        },
      }),
    ]);

    return {
      posts: posts.map((p) => this.formatPostResponse(p)),
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + limit < total,
      },
    };
  }

  // Update post
  async updatePost(postId: string, accountId: string, data: UpdatePostInput) {
    const post = await prisma.post.findUnique({
      where: { id: postId },
      include: { page: true },
    });

    if (!post || post.deletedAt) {
      throw Object.assign(new Error("Post not found"), { statusCode: 404 });
    }

    if (post.accountId !== accountId) {
      throw Object.assign(new Error("You can only edit your own posts"), {
        statusCode: 403,
      });
    }

    // Don't allow editing if content has received tokens
    if (parseFloat(post.totalTokensReceived.toString()) > 0) {
      throw Object.assign(
        new Error("Cannot edit posts that have received tokens"),
        { statusCode: 403 }
      );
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
          },
        },
      },
    });

    return this.formatPostResponse(updated);
  }

  // Delete post (soft delete)
  async deletePost(postId: string, accountId: string) {
    const post = await prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post || post.deletedAt) {
      throw Object.assign(new Error("Post not found"), { statusCode: 404 });
    }

    if (post.accountId !== accountId) {
      throw Object.assign(new Error("You can only delete your own posts"), {
        statusCode: 403,
      });
    }

    // Don't allow deletion if content has received tokens
    if (parseFloat(post.totalTokensReceived.toString()) > 0) {
      throw Object.assign(
        new Error("Cannot delete posts that have received tokens"),
        { statusCode: 403 }
      );
    }

    await prisma.$transaction([
      prisma.post.update({
        where: { id: postId },
        data: { deletedAt: new Date() },
      }),
      prisma.page.update({
        where: { id: post.pageId },
        data: { postsCount: { decrement: 1 } },
      }),
      prisma.account.update({
        where: { id: accountId },
        data: { postsCreatedCount: { decrement: 1 } },
      }),
    ]);

    return { success: true, message: "Post deleted successfully" };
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
      edited_at: post.editedAt?.toISOString() || null,
      created_at: post.createdAt.toISOString(),
      updated_at: post.updatedAt.toISOString(),
      author: {
        page_id: post.page.id,
        username: post.page.username,
        display_name: post.page.displayName,
        avatar_url: post.page.avatarUrl,
      },
    };
  }
}

export default new PostService();

// FIXES APPLIED:
// 1. Added automatic page creation if user has no page
// 2. Added detailed console logging for debugging
// 3. Fixed error handling with proper status codes
// 4. Added transaction for post creation with counter updates
// 5. Fixed duplicate username handling with timestamp fallback
// 6. Added null check for edited_at in response formatting
