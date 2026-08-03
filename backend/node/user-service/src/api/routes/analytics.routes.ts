import { Router } from 'express';
import prisma from '../../utils/prisma';
import { authenticateToken } from '../../middleware/auth.middleware';

const router = Router();

// Get Analytics Summary
router.get('/summary', authenticateToken, async (req, res, next) => {
  const accountId = req.user?.accountId;

  if (!accountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    // 1. Daily Earnings (Last 7 Days)
    const dailyEarningsResult: any[] = await prisma.$queryRaw`
      SELECT to_char(created_at, 'YYYY-MM-DD') as date, SUM(tokens_to_creator) as amount
       FROM token_transactions
       WHERE recipient_account_id = ${accountId} 
         AND created_at > NOW() - INTERVAL '7 days'
         AND tokens_to_creator > 0
       GROUP BY to_char(created_at, 'YYYY-MM-DD')
       ORDER BY date ASC
    `;

    // Fill in missing days
    const dailyEarnings = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const found = dailyEarningsResult.find(r => r.date === dateStr);
      dailyEarnings.push({
        date: dateStr,
        amount: found ? parseFloat(found.amount) : 0
      });
    }

    // 2. Top Earning Posts (Last 30 Days)
    const topPosts: any[] = await prisma.$queryRaw`
      SELECT post_id, content, total_tokens_received, created_at, comments_count
       FROM posts
       WHERE account_id = ${accountId} 
         AND created_at > NOW() - INTERVAL '30 days'
       ORDER BY total_tokens_received DESC
       LIMIT 5
    `;

    // 3. Totals
    const totalsResult: any[] = await prisma.$queryRaw`
      SELECT 
            (SELECT COALESCE(SUM(tokens_to_creator), 0) FROM token_transactions WHERE recipient_account_id = ${accountId}) as total_lifetime,
            (SELECT COALESCE(SUM(tokens_to_creator), 0) FROM token_transactions WHERE recipient_account_id = ${accountId} AND created_at > NOW() - INTERVAL '30 days') as total_30d
    `;

    res.json({
      daily_earnings: dailyEarnings,
      top_posts: topPosts,
      totals: {
          lifetime: parseFloat(totalsResult[0].total_lifetime),
          last_30d: parseFloat(totalsResult[0].total_30d)
      }
    });

  } catch (error) {
    next(error);
  }
});

export default router;
