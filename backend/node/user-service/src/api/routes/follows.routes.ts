import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../utils/db';
import { authenticateToken as authenticate } from '../../middleware/auth.middleware';

const router = Router();

// Follow a page
router.post('/:username/follow', authenticate, async (req, res) => {
  const { username } = req.params;
  const followerAccountId = req.user?.accountId;

  if (!followerAccountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    // Get page_id from username
    const pageResult = await pool.query(
      'SELECT page_id FROM pages WHERE username = $1',
      [username]
    );

    if (pageResult.rows.length === 0) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const followingPageId = pageResult.rows[0].page_id;

    // Insert follow
    await pool.query(
      `INSERT INTO follows (follower_account_id, following_page_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [followerAccountId, followingPageId]
    );

    // Increment follower count on page (optional, if denormalized)
    await pool.query(
      'UPDATE pages SET followers_count = followers_count + 1 WHERE page_id = $1',
      [followingPageId]
    );

    res.json({ message: 'Followed successfully' });
  } catch (error) {
    console.error('Follow error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Unfollow a page
router.delete('/:username/follow', authenticate, async (req, res) => {
  const { username } = req.params;
  const followerAccountId = req.user?.accountId;

  if (!followerAccountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const pageResult = await pool.query(
      'SELECT page_id FROM pages WHERE username = $1',
      [username]
    );

    if (pageResult.rows.length === 0) {
      return res.status(404).json({ error: 'Page not found' });
    }

    const followingPageId = pageResult.rows[0].page_id;

    const result = await pool.query(
      `DELETE FROM follows 
       WHERE follower_account_id = $1 AND following_page_id = $2
       RETURNING *`,
      [followerAccountId, followingPageId]
    );

    if (result.rowCount && result.rowCount > 0) {
       // Decrement follower count
       await pool.query(
        'UPDATE pages SET followers_count = followers_count - 1 WHERE page_id = $1',
        [followingPageId]
      );
    }

    res.json({ message: 'Unfollowed successfully' });
  } catch (error) {
    console.error('Unfollow error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get followers status
router.get('/:username/status', authenticate, async (req, res) => {
    const { username } = req.params;
    const followerAccountId = req.user?.accountId;
  
    if (!followerAccountId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  
    try {
      const result = await pool.query(
        `SELECT EXISTS(
           SELECT 1 FROM follows f
           JOIN pages p ON f.following_page_id = p.page_id
           WHERE p.username = $1 AND f.follower_account_id = $2
         ) as is_following`,
        [username, followerAccountId]
      );
  
      res.json({ is_following: result.rows[0].is_following });
    } catch (error) {
      console.error('Status error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

export default router;
