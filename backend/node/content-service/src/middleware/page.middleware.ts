// middleware/page.middleware.ts - NEW FILE
import { Response, NextFunction } from 'express';
import prisma from '../utils/prisma';

export interface PageRequest extends Request {
  user?: {
    accountId: string;
    phone: string;
  };
  page?: {
    id: string;
    username: string;
    displayName: string;
  };
}

/**
 * Middleware to ensure user has an active page before creating content
 * Automatically creates page if missing
 */
export const ensureUserHasPage = async (
  req: any,
  res: Response,
  next: NextFunction
) => {
  try {
    const accountId = req.user!.accountId;

    // Try to find existing page
    let page = await prisma.page.findFirst({
      where: { 
        accountId,
        isActive: true,
        isPrimary: true
      }
    });

    // Auto-create page if missing
    if (!page) {
      console.log(`📝 Auto-creating page for account: ${accountId}`);

      // Get account info
      const account = await prisma.account.findUnique({
        where: { id: accountId }
      });

      if (!account) {
        return res.status(400).json({ 
          error: 'Account not found',
          message: 'Please register first'
        });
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
            bio: 'New Kudos user',
            isPrimary: true,
            isActive: true,
          }
        });
        
        console.log(`✅ Auto-created page: ${username}`);
      } catch (error: any) {
        // Handle duplicate username (edge case)
        if (error.code === 'P2002') {
          const timestampUsername = `user_${accountId.substring(0, 8)}_${Date.now()}`;
          page = await prisma.page.create({
            data: {
              accountId,
              username: timestampUsername,
              displayName,
              bio: 'New Kudos user',
              isPrimary: true,
              isActive: true,
            }
          });
          console.log(`✅ Auto-created page with timestamp: ${timestampUsername}`);
        } else {
          throw error;
        }
      }
    }

    // Attach page to request
    req.page = {
      id: page.id,
      username: page.username,
      displayName: page.displayName
    };

    next();
  } catch (error) {
    console.error('Error in ensureUserHasPage middleware:', error);
    res.status(500).json({ 
      error: 'Failed to verify profile',
      message: 'An error occurred while checking your profile'
    });
  }
};