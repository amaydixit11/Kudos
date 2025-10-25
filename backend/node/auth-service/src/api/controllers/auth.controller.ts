// src/api/controllers/auth.controller.ts
import { Request, Response, NextFunction } from "express";
import prisma from "../../utils/prisma";
import { sendOtp as sendOtpService } from "../services/otp.service";
import { sendOtpSchema, verifyOtpSchema } from "../schemas/auth.schema";
import jwt from "jsonwebtoken";
import crypto from "crypto";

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
    const { phone } = sendOtpSchema.parse(req.body);

    const code = generateOtp();
    const codeHash = hashCode(code);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Create verification record
    const verification = await prisma.verification.create({
      data: {
        phoneNumber: phone,
        code,
        codeHash,
        expiresAt,
      },
    });

    // Send OTP via Twilio
    await sendOtpService(phone, code);

    res.status(200).json({
      verification_id: verification.id,
      expires_at: expiresAt.toISOString(),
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
    let account = await prisma.account.findUnique({
      where: { phone: verification.phoneNumber },
    });

    if (!account) {
      // Create new account
      account = await prisma.account.create({
        data: {
          phone: verification.phoneNumber,
          phoneVerifiedAt: new Date(),
        },
      });
    } else {
      // Update last active time
      await prisma.account.update({
        where: { id: account.id },
        data: {
          lastActiveAt: new Date(),
          phoneVerifiedAt: new Date(),
        },
      });
    }

    const tokenPayload = {
      accountId: account.id,
      phone: account.phone,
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