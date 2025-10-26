"use client";

import { useState } from "react";
import { useAuth } from "@/lib/queries";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [verificationId, setVerificationId] = useState("");

  const { sendOtp, verifyOtp, isSendingOtp, isVerifyingOtp } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const handleSendOtp = async () => {
    if (!phone.match(/^\+[1-9]\d{1,14}$/)) {
      toast({
        variant: "error",
        title: "Invalid phone number",
        description: "Please enter a valid phone number with country code",
      });
      return;
    }

    try {
      const response = await sendOtp({ phone });
      setVerificationId(response.verification_id);
      setStep("otp");
      toast({
        variant: "success",
        title: "OTP sent",
        description: "Check your phone for the verification code",
      });
    } catch (error) {
      if (error instanceof ApiError) {
        toast({ variant: "error", title: "Error", description: error.message });
      } else {
        toast({
          variant: "error",
          title: "Error",
          description: "Failed to send OTP",
        });
      }
    }
  };

  const handleVerifyOtp = async () => {
    if (code.length !== 6) {
      toast({
        variant: "error",
        title: "Invalid code",
        description: "Please enter a 6-digit code",
      });
      return;
    }

    try {
      await verifyOtp({ verification_id: verificationId, code });
      toast({
        variant: "success",
        title: "Welcome!",
        description: "You've successfully logged in",
      });
      router.push("/onboarding");
    } catch (error) {
      if (error instanceof ApiError) {
        toast({ variant: "error", title: "Error", description: error.message });
      } else {
        toast({
          variant: "error",
          title: "Error",
          description: "Failed to verify OTP",
        });
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="w-full max-w-md p-8 shadow-lg">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary">Kudos</h1>
          <p className="text-muted-foreground mt-2">Token-based social network</p>
        </div>

        {step === "phone" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Phone Number
              </label>
              <Input
                type="tel"
                placeholder="+1234567890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isSendingOtp}
                onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Include country code (e.g., +1 for US)
              </p>
            </div>
            <Button
              onClick={handleSendOtp}
              disabled={isSendingOtp || !phone}
              className="w-full"
            >
              {isSendingOtp ? "Sending..." : "Send OTP"}
            </Button>
          </div>
        )}

        {step === "otp" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Verification Code
              </label>
              <Input
                type="text"
                placeholder="000000"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                maxLength={6}
                disabled={isVerifyingOtp}
                onKeyDown={(e) => e.key === "Enter" && handleVerifyOtp()}
                autoFocus
              />
              <p className="text-xs text-muted-foreground mt-1">
                Enter the 6-digit code sent to your phone
              </p>
            </div>
            <Button
              onClick={handleVerifyOtp}
              disabled={isVerifyingOtp || code.length !== 6}
              className="w-full"
            >
              {isVerifyingOtp ? "Verifying..." : "Verify"}
            </Button>
            <Button
              onClick={() => {
                setStep("phone");
                setCode("");
              }}
              variant="outline"
              className="w-full"
              disabled={isVerifyingOtp}
            >
              Back
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}