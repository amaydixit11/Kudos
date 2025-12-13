"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";
import { Sparkles, Phone, KeyRound, ArrowRight, Loader2 } from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth.store";
import { authApi } from "@/lib/api/endpoints/auth.api";
import { apiClient } from "@/lib/api/client";
import { pagesApi } from "@/lib/api/endpoints/pages.api";

export default function LoginPage() {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [verificationId, setVerificationId] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { setAuth, setPage } = useAuthStore();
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

    setIsLoading(true);
    try {
      const response = await authApi.sendOtp({ phone });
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
    } finally {
      setIsLoading(false);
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

    setIsLoading(true);
    try {
      // 1. Verify OTP and get tokens
      const response = await authApi.verifyOtp({
        verification_id: verificationId,
        code,
      });

      const { account, tokens } = response;
      
      // 2. Set auth state FIRST
      setAuth(tokens.access, account);
      
      // 3. Wait a tick for state to propagate
      await new Promise((resolve) => setTimeout(resolve, 100));
      
      // 4. Try to get user's page directly using the NEW token
      // We need to manually set the header since axios interceptor might not have it yet
      let hasPage = false;
      try {
        const pageResponse = await apiClient.get("/pages/me", {
          headers: {
            Authorization: `Bearer ${tokens.access}`,
          },
        });
        if (pageResponse.data && pageResponse.data.page_id) {
          hasPage = true;
          setPage(pageResponse.data);
        }
      } catch (pageError: any) {
        // 404 = no page yet, which is fine for new users
        // Any other error, we treat as no page
        if (pageError?.response?.status !== 404) {
          console.log("Page check error:", pageError);
        }
        hasPage = false;
      }

      toast({
        variant: "success",
        title: hasPage ? "Welcome back!" : "Welcome!",
        description: hasPage ? "You've successfully logged in" : "Let's set up your profile",
      });

      // 5. Navigate using replace to prevent back navigation to login
      if (hasPage) {
        router.replace("/feed");
      } else {
        router.replace("/onboarding");
      }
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
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-stone-100 relative overflow-hidden">
      {/* Subtle pattern background */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03]">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle, #292524 1px, transparent 1px)`,
            backgroundSize: '20px 20px'
          }}
        />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo Section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-2xl mb-4 border-2 border-stone-900 neo-shadow">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl font-black text-stone-900">
            Kudos
          </h1>
          <p className="text-stone-500 mt-2 font-medium">
            Token-powered social network
          </p>
        </div>

        {/* Card */}
        <Card className="p-8 bg-white border-2 border-stone-900 rounded-2xl neo-shadow">
          {step === "phone" && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-xl mb-3 border-2 border-stone-900">
                  <Phone className="w-6 h-6 text-indigo-600" />
                </div>
                <h2 className="text-xl font-bold text-stone-900">Enter your phone</h2>
                <p className="text-stone-500 text-sm mt-1">We'll send you a verification code</p>
              </div>

              <div>
                <Input
                  type="tel"
                  placeholder="+1234567890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isLoading}
                  onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
                  className="bg-white border-2 border-stone-300 text-stone-900 placeholder:text-stone-400 h-12 text-lg focus:border-indigo-500 focus:ring-indigo-500/20 rounded-lg"
                />
                <p className="text-xs text-stone-500 mt-2 font-medium">
                  Include country code (e.g., +1 for US)
                </p>
              </div>

              <Button
                onClick={handleSendOtp}
                disabled={isLoading || !phone}
                className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-lg border-2 border-stone-900 neo-shadow-sm transition-all"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>
            </div>
          )}

          {step === "otp" && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-xl mb-3 border-2 border-stone-900">
                  <KeyRound className="w-6 h-6 text-indigo-600" />
                </div>
                <h2 className="text-xl font-bold text-stone-900">Verify your phone</h2>
                <p className="text-stone-500 text-sm mt-1">
                  Enter the 6-digit code sent to <span className="text-indigo-600 font-bold">{phone}</span>
                </p>
              </div>

              <div>
                <Input
                  type="text"
                  placeholder="000000"
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  maxLength={6}
                  disabled={isLoading}
                  onKeyDown={(e) => e.key === "Enter" && handleVerifyOtp()}
                  autoFocus
                  className="bg-white border-2 border-stone-300 text-stone-900 placeholder:text-stone-400 h-14 text-2xl text-center tracking-[0.5em] font-mono focus:border-indigo-500 focus:ring-indigo-500/20 rounded-lg"
                />
              </div>

              <div className="space-y-3">
                <Button
                  onClick={handleVerifyOtp}
                  disabled={isLoading || code.length !== 6}
                  className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-lg border-2 border-stone-900 neo-shadow-sm transition-all"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Verify & Continue"
                  )}
                </Button>
                <Button
                  onClick={() => {
                    setStep("phone");
                    setCode("");
                  }}
                  variant="ghost"
                  className="w-full text-stone-500 hover:text-stone-900 hover:bg-stone-100 font-medium"
                  disabled={isLoading}
                >
                  Use a different number
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Footer */}
        <p className="text-center text-stone-500 text-sm mt-6 font-medium">
          By continuing, you agree to our Terms of Service
        </p>
      </div>
    </div>
  );
}
