import { Router } from 'express';
import prisma from '../../utils/prisma';
import { authenticateToken } from '../../middleware/auth.middleware';

const router = Router();

// Get recent notifications
router.get('/', authenticateToken, async (req, res, next) => {
  const accountId = req.user?.accountId;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = parseInt(req.query.offset as string) || 0;

  if (!accountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const notifications = await prisma.$queryRaw`
      SELECT n.*, 
          CASE WHEN n.reference_type = 'post' THEN json_build_object('id', p.post_id, 'content', LEFT(p.content, 50))
               WHEN n.reference_type = 'comment' THEN json_build_object('id', c.comment_id, 'content', LEFT(c.content, 50))
               ELSE NULL
          END as reference_data
       FROM notifications n
       LEFT JOIN posts p ON n.reference_type = 'post' AND n.reference_id = p.post_id
       LEFT JOIN comments c ON n.reference_type = 'comment' AND n.reference_id = c.comment_id
       WHERE n.account_id = ${accountId}
       ORDER BY n.created_at DESC
       LIMIT ${limit} OFFSET ${offset}
    `;

    res.json({ notifications });
  } catch (error) {
    next(error);
  }
});

// Get unread count
router.get('/unread-count', authenticateToken, async (req, res, next) => {
    const accountId = req.user?.accountId;

    if (!accountId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const result = await prisma.notification.count({
          where: {
            accountId,
            isRead: false
          }
        });
        res.json({ count: result });
    } catch (error) {
        next(error);
    }
});

// Mark as read
router.put('/:id/read', authenticateToken, async (req, res, next) => {
  const accountId = req.user?.accountId;
  const { id } = req.params;

  if (!accountId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    await prisma.notification.updateMany({
      where: {
        id,
        accountId
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });

    res.json({ message: 'Marked as read' });
  } catch (error) {
    next(error);
  }
});

// Mark all as read
router.put('/read-all', authenticateToken, async (req, res, next) => {
    const accountId = req.user?.accountId;

    if (!accountId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        await prisma.notification.updateMany({
          where: {
            accountId,
            isRead: false
          },
          data: {
            isRead: true,
            readAt: new Date()
          }
        });
        res.json({ message: 'All marked as read' });
    } catch (error) {
        next(error);
    }
});

export default router;
