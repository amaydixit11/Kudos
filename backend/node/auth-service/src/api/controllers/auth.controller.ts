// src/api/controllers/auth.controller.ts
import { Request, Response, NextFunction } from "express";
import prisma from "../../utils/prisma";
import { sendOtp as sendOtpService } from "../services/otp.service";
import { sendOtpSchema, verifyOtpSchema } from "../schemas/auth.schema";
import jwt from "jsonwebtoken";

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

export const sendOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { phone } = sendOtpSchema.parse(req.body);

    let account = await prisma.account.findUnique({ where: { phone } });
    if (!account) {
      account = await prisma.account.create({ data: { phone } });
    }

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    const verification = await prisma.verification.create({
      data: {
        code,
        accountId: account.id,
        expiresAt,
      },
    });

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
      include: { account: true },
    });

    if (!verification) throw new Error("Invalid verification ID");
    if (verification.verified) throw new Error("OTP already used");
    if (verification.code !== code) throw new Error("Invalid OTP");
    if (verification.expiresAt < new Date()) throw new Error("OTP expired");

    // Mark as verified
    await prisma.verification.update({
      where: { id: verification_id },
      data: { verified: true },
    });

    const tokenPayload = {
      accountId: verification.account.id,
      phone: verification.account.phone,
    };
    const accessToken = jwt.sign(tokenPayload, process.env.JWT_SECRET!, {
      // expiresIn: process.env.JWT_EXPIRES_IN || "15m",
      expiresIn: "1h",
    });

    const refreshToken = jwt.sign(tokenPayload, process.env.JWT_SECRET!, {
      expiresIn: "7d",
    });

    res.status(200).json({
      account: {
        account_id: verification.account.id,
        phone_number: verification.account.phone,
        token_balance: verification.account.tokenBalance,
      },
      tokens: { access: accessToken, refresh: refreshToken },
    });
  } catch (err) {
    next(err);
  }
};
