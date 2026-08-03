// src/api/controllers/auth.controller.ts
import { Request, Response, NextFunction } from "express";
import prisma from "../../utils/prisma";
import { sendOtp as sendOtpService, sendEmailOtp } from "../services/otp.service";
import { sendOtpSchema, verifyOtpSchema } from "../schemas/auth.schema";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { supabase } from "../../utils/supabase";

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

const hashCode = (code: string): string => {
  return crypto.createHash("sha256").update(code).digest("hex");
};

export const sendOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { phone, email } = sendOtpSchema.parse(req.body);

    const code = generateOtp();
    const codeHash = hashCode(code);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Create verification record
    const verification = await (prisma.verification as any).create({
      data: {
        phoneNumber: phone || null,
        email: email || null,
        code,
        codeHash,
        expiresAt,
      },
    });

    // Send OTP via appropriate channel
    if (email) {
      await sendEmailOtp(email, code);
    } else if (phone) {
      await sendOtpService(phone, code);
    }

    res.status(200).json({
      verification_id: verification.id,
      expires_at: expiresAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
};

export const supabaseLogin = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { supabase_token } = req.body;

    if (!supabase_token) {
      return res.status(400).json({ error: "Supabase token required" });
    }

    // 1. Verify token with Supabase using direct HTTP call
    console.log(`🔍 Verifying Supabase token (length=${supabase_token.length})`);
    
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;
    
    if (!supabaseUrl || !supabaseKey) {
      console.error("❌ Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars");
      return res.status(500).json({ error: "Server configuration error" });
    }

    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${supabase_token}`,
        apikey: supabaseKey,
      },
    });

    if (!userResponse.ok) {
      const errorBody = await userResponse.text();
      console.error(`❌ Supabase /auth/v1/user responded ${userResponse.status}:`, errorBody);
      return res.status(401).json({ 
        error: "Invalid Supabase token", 
        details: `Supabase returned ${userResponse.status}: ${errorBody}` 
      });
    }

    const user = await userResponse.json();
    console.log(`✅ Supabase user verified: ${user.email} (${user.id})`);

    const email = user.email;
    if (!email) {
      return res.status(400).json({ error: "Supabase user has no email" });
    }

    // 2. Find or create local account
    let account = await (prisma.account as any).findUnique({
      where: { email },
    });

    if (!account) {
      // Create new account for this email
      account = await (prisma.account as any).create({
        data: {
          email,
          emailVerifiedAt: new Date(),
          isEarlyAdopter: true, // Assign as early adopter if login through Google/Supabase
        },
      });
    } else {
      // Update last active
      account = await (prisma.account as any).update({
        where: { id: account.id },
        data: {
          lastActiveAt: new Date(),
          emailVerifiedAt: new Date(),
        },
      });
    }

    // 3. Issue Kudos tokens
    const tokenPayload = {
      accountId: account.id,
      email: account.email,
    };

    const accessToken = jwt.sign(tokenPayload, process.env.JWT_SECRET!, {
      expiresIn: "1h",
    });

    const refreshToken = jwt.sign(tokenPayload, process.env.JWT_SECRET!, {
      expiresIn: "7d",
    });

    res.status(200).json({
      account: {
        account_id: account.id,
        email: account.email,
        phone_number: account.phone,
        token_balance: Number(account.tokenBalance),
      },
      tokens: {
        access: accessToken,
        refresh: refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const verifyOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { verification_id, code } = verifyOtpSchema.parse(req.body);

    const verification = await prisma.verification.findUnique({
      where: { id: verification_id },
    });

    if (!verification) {
      return res.status(400).json({ error: "Invalid verification ID" });
    }

    if (verification.verifiedAt) {
      return res.status(400).json({ error: "OTP already used" });
    }

    if (verification.expiresAt < new Date()) {
      return res.status(400).json({ error: "OTP expired" });
    }

    // Check attempts
    if (verification.attempts >= verification.maxAttempts) {
      return res.status(400).json({ error: "Maximum attempts exceeded" });
    }

    // Verify code
    if (verification.code !== code) {
      // Increment attempts
      await prisma.verification.update({
        where: { id: verification_id },
        data: { attempts: verification.attempts + 1 },
      });
      return res.status(400).json({ error: "Invalid OTP" });
    }

    // Mark as verified
    await prisma.verification.update({
      where: { id: verification_id },
      data: { verifiedAt: new Date() },
    });

    // Find or create account
    const v = verification as any;
    const identifier = v.email ? { email: v.email } : { phone: v.phoneNumber as string };
    
    let account = await (prisma.account as any).findUnique({
      where: identifier,
    });

    if (!account) {
      // Create new account
      account = await (prisma.account as any).create({
        data: {
          ...identifier,
          ...(v.email ? { emailVerifiedAt: new Date() } : { phoneVerifiedAt: new Date() }),
        },
      });
    } else {
      // Update last active time and verification status
      await (prisma.account as any).update({
        where: { id: account.id },
        data: {
          lastActiveAt: new Date(),
          ...(v.email ? { emailVerifiedAt: new Date() } : { phoneVerifiedAt: new Date() }),
        },
      });
    }

    const tokenPayload = {
      accountId: account.id,
      phone: account.phone,
      email: account.email,
    };

    const accessToken = jwt.sign(tokenPayload, process.env.JWT_SECRET!, {
      expiresIn: "1h",
    });

    const refreshToken = jwt.sign(tokenPayload, process.env.JWT_SECRET!, {
      expiresIn: "7d",
    });

    res.status(200).json({
      account: {
        account_id: account.id,
        phone_number: account.phone,
        email: account.email,
        token_balance: Number(account.tokenBalance),
      },
      tokens: {
        access: accessToken,
        refresh: refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
};