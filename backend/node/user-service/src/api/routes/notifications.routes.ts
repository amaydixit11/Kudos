import { Router } from 'express';
import { pool } from '../../utils/db';
import { authenticateToken as authenticate } from '../../middleware/auth.middleware';

const router = Router();

// Get recent notifications
router.get('/', authenticate, async (req, res) => {
  const accountId = req.user?.accountId;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = parseInt(req.query.offset as string) || 0;

  if (!accountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const result = await pool.query(
      `SELECT n.*, 
          CASE WHEN n.reference_type = 'post' THEN json_build_object('id', p.post_id, 'content', LEFT(p.content, 50))
               WHEN n.reference_type = 'comment' THEN json_build_object('id', c.comment_id, 'content', LEFT(c.content, 50))
               ELSE NULL
          END as reference_data
       FROM notifications n
       LEFT JOIN posts p ON n.reference_type = 'post' AND n.reference_id = p.post_id
       LEFT JOIN comments c ON n.reference_type = 'comment' AND n.reference_id = c.comment_id
       WHERE n.account_id = $1
       ORDER BY n.created_at DESC
       LIMIT $2 OFFSET $3`,
      [accountId, limit, offset]
    );

    res.json({ notifications: result.rows });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get unread count
router.get('/unread-count', authenticate, async (req, res) => {
    const accountId = req.user?.accountId;

    if (!accountId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const result = await pool.query(
            `SELECT COUNT(*) as count FROM notifications WHERE account_id = $1 AND is_read = FALSE`,
            [accountId]
        );
        res.json({ count: parseInt(result.rows[0].count) });
    } catch (error) {
        console.error('Get unread count error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Mark as read
router.put('/:id/read', authenticate, async (req, res) => {
  const accountId = req.user?.accountId;
  const { id } = req.params;

  if (!accountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE, read_at = NOW() 
       WHERE notification_id = $1 AND account_id = $2`,
      [id, accountId]
    );

    res.json({ message: 'Marked as read' });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark all as read
router.put('/read-all', authenticate, async (req, res) => {
    const accountId = req.user?.accountId;

    if (!accountId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        await pool.query(
            `UPDATE notifications SET is_read = TRUE, read_at = NOW() 
             WHERE account_id = $1 AND is_read = FALSE`,
            [accountId]
        );
        res.json({ message: 'All marked as read' });
    } catch (error) {
        console.error('Mark all read error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
