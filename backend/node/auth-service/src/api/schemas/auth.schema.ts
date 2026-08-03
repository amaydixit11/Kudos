// src/api/schemas/auth.schema.ts
import { z } from 'zod';

export const sendOtpSchema = z.object({
  phone: z.string().min(10).max(15).optional(),
  email: z.string().email().optional(),
}).refine(data => data.phone || data.email, {
  message: "Either phone or email must be provided",
  path: ["phone", "email"],
});

export const verifyOtpSchema = z.object({
  verification_id: z.string(),
  code: z.string().length(6),
});
