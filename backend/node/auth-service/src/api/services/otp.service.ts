// src/api/services/otp.service.ts
import twilio from "twilio";
import dotenv from "dotenv";
dotenv.config();

const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);

export const sendOtp = async (phone: string, code: string) => {
  try {
    const message = await client.messages.create({
      body: `Your Kudos OTP code is: ${code}`,
      from: process.env.TWILIO_PHONE,
      to: phone,
    });
    console.log(`✅ SMS sent to ${phone}: ${message.sid}`);
  } catch (error) {
    console.error(`❌ Failed to send SMS to ${phone}:`, error);
    throw error;
  }
};

export const sendEmailOtp = async (email: string, code: string) => {
  // MOCK: In a real app, use SendGrid, Mailgun, or AWS SES
  console.log('--------------------------------------------');
  console.log(`📧 MOCK EMAIL SENT TO: ${email}`);
  console.log(`🔑 OTP CODE: ${code}`);
  console.log('--------------------------------------------');
  
  // Return success
  return Promise.resolve();
};
