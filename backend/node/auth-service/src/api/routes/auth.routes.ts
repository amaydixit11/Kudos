import { Router } from "express";
import { sendOtp, verifyOtp, supabaseLogin } from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";
import prisma from "../../utils/prisma";

const router = Router();

router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/supabase", supabaseLogin);

router.get("/me", authenticate, async (req: any, res) => {
  try {
    const account = await prisma.account.findUnique({
      where: { id: req.user.accountId },
      select: {
        id: true,
        phone: true,
        tokenBalance: true,
        tokensEarnedLifetime: true,
        tokensSpentLifetime: true,
        postsCreatedCount: true,
        commentsCreatedCount: true,
        lastActiveAt: true,
        createdAt: true,
      },
    });

    if (!account) {
      return res.status(404).json({ error: "Account not found" });
    }

    res.status(200).json({
      account: {
        account_id: account.id,
        phone_number: account.phone,
        token_balance: Number(account.tokenBalance),
        tokens_earned_lifetime: Number(account.tokensEarnedLifetime),
        tokens_spent_lifetime: Number(account.tokensSpentLifetime),
        posts_created_count: account.postsCreatedCount,
        comments_created_count: account.commentsCreatedCount,
        last_active_at: account.lastActiveAt,
        created_at: account.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch account" });
  }
});
export default router;
