// src/api/services/otp.service.ts
import twilio from "twilio";
import dotenv from "dotenv";
dotenv.config();

const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);

export const sendOtp = async (phone: string, code: string) => {
  await client.messages
    .create({
      body: `Your OTP code is: ${code}`,
      from: process.env.TWILIO_PHONE,
      to: phone,
    })
    .then((message) => console.log(message.sid));
};
