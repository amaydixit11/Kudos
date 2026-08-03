import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../utils/prisma';
import { authenticateToken } from '../../middleware/auth.middleware';

const router = Router();

// Follow a page
router.post('/:username/follow', authenticateToken, async (req, res, next) => {
  const { username } = req.params;
  const followerAccountId = req.user?.accountId;

  if (!followerAccountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    // Get page_id from username
    const page = await prisma.page.findUnique({
      where: { username },
      select: { id: true }
    });

    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const followingPageId = page.id;

    // Use a transaction to ensure atomicity
    await prisma.$transaction(async (tx) => {
      // Insert follow
      await tx.follow.upsert({
        where: {
          followerAccountId_followingPageId: {
            followerAccountId,
            followingPageId,
          }
        },
        create: {
          followerAccountId,
          followingPageId,
        },
        update: {}, // Do nothing on conflict
      });

      // Increment follower count on page
      await tx.page.update({
        where: { id: followingPageId },
        data: { followersCount: { increment: 1 } }
      });
    });

    res.json({ message: 'Followed successfully' });
  } catch (error) {
    next(error);
  }
});

// Unfollow a page
router.delete('/:username/follow', authenticateToken, async (req, res, next) => {
  const { username } = req.params;
  const followerAccountId = req.user?.accountId;

  if (!followerAccountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const page = await prisma.page.findUnique({
      where: { username },
      select: { id: true }
    });

    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const followingPageId = page.id;

    await prisma.$transaction(async (tx) => {
      // Delete follow
      try {
        await tx.follow.delete({
          where: {
            followerAccountId_followingPageId: {
              followerAccountId,
              followingPageId,
            }
          }
        });

        // Decrement follower count
        await tx.page.update({
          where: { id: followingPageId },
          data: { followersCount: { decrement: 1 } }
        });
      } catch (err) {
        // Record not found is fine, means already unfollowed
      }
    });

    res.json({ message: 'Unfollowed successfully' });
  } catch (error) {
    next(error);
  }
});

// Get followers status
router.get('/:username/status', authenticateToken, async (req, res, next) => {
  const { username } = req.params;
  const followerAccountId = req.user?.accountId;

  if (!followerAccountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const isFollowing = await prisma.follow.findUnique({
      where: {
        followerAccountId_followingPageId: {
          followerAccountId,
          followingPageId: (await prisma.page.findUnique({ where: { username }, select: { id: true } }))?.id || '',
        }
      }
    });

    res.json({ is_following: !!isFollowing });
  } catch (error) {
    next(error);
  }
});

export default router;
