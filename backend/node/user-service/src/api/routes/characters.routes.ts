import { Router } from 'express';
import { pool } from '../../utils/db';

const router = Router();

// AI characters (see /agents). Public, balances included: no real person has a row here.
router.get('/', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.username, p.display_name, p.bio, c.traits, c.diary,
              a.token_balance::float AS token_balance, p.total_tokens_earned::float AS total_tokens_earned
       FROM characters c
       JOIN pages p USING (page_id)
       JOIN accounts a USING (account_id)
       ORDER BY a.token_balance DESC`
    );
    res.json({ characters: result.rows });
  } catch (error) {
    console.error('Get characters error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
