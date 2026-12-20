import { Router } from 'express';
import { pool } from '../../utils/db';
import { authenticateToken as authenticate } from '../../middleware/auth.middleware';

const router = Router();

// Top Creators (Most tokens earned)
router.get('/creators', authenticate, async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 10;

  try {
    const result = await pool.query(
      `SELECT page_id, username, display_name, avatar_url, total_tokens_earned, followers_count
       FROM pages 
       WHERE is_active = TRUE
       ORDER BY total_tokens_earned DESC
       LIMIT $1`,
      [limit]
    );

    res.json({ creators: result.rows });
  } catch (error) {
    console.error('Get top creators error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Top Spenders (Most tokens spent)
router.get('/spenders', authenticate, async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 10;

  try {
    // Join with pages to get display info for the account
    // Note: Assuming 1:1 account-page relationship for MVP as per schema notes
    const result = await pool.query(
      `SELECT p.page_id, p.username, p.display_name, p.avatar_url, a.tokens_spent_lifetime
       FROM accounts a
       JOIN pages p ON a.account_id = p.account_id
       WHERE p.is_active = TRUE
       ORDER BY a.tokens_spent_lifetime DESC
       LIMIT $1`,
      [limit]
    );

    res.json({ spenders: result.rows });
  } catch (error) {
    console.error('Get top spenders error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
