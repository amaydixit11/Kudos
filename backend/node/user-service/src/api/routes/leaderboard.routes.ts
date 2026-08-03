import { Router } from 'express';
import prisma from '../../utils/prisma';
import { authenticateToken } from '../../middleware/auth.middleware';

const router = Router();

// Top Creators (Most tokens earned)
router.get('/creators', authenticateToken, async (req, res, next) => {
  const limit = parseInt(req.query.limit as string) || 10;

  try {
    const creators = await prisma.page.findMany({
      where: { isActive: true },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        totalTokensEarned: true,
        followersCount: true,
      },
      orderBy: { totalTokensEarned: 'desc' },
      take: limit,
    });

    res.json({ creators });
  } catch (error) {
    next(error);
  }
});

// Top Spenders (Most tokens spent)
router.get('/spenders', authenticateToken, async (req, res, next) => {
  const limit = parseInt(req.query.limit as string) || 10;

  try {
    // Join with pages to get display info for the account
    const spenders = await prisma.account.findMany({
      select: {
        tokensSpentLifetime: true,
        pages: {
          where: { isActive: true, isPrimary: true },
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          }
        }
      },
      orderBy: { tokensSpentLifetime: 'desc' },
      take: limit,
    });

    // Flatten the result to match expected format
    const flattenedSpenders = spenders.map(s => ({
      ...s.pages[0],
      tokens_spent_lifetime: s.tokensSpentLifetime
    }));

    res.json({ spenders: flattenedSpenders });
  } catch (error) {
    next(error);
  }
});

export default router;
