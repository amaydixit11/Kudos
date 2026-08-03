"use client";

import { useState, useEffect, useRef } from "react";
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
import { supabase } from "@/lib/supabase";
import { Chrome } from "lucide-react"; // Using Chrome icon for Google

export default function LoginPage() {
  const [step, setStep] = useState<"identifier" | "otp">("identifier");
  const [loginMethod, setLoginMethod] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [verificationId, setVerificationId] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { setAuth, setPage } = useAuthStore();
  const { toast } = useToast();
  const router = useRouter();

  const syncingRef = useRef(false);

  // Handle Supabase auth state changes (Google redirect, magic link, etc.)
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // Only handle fresh sign-ins, not stale session restores
        if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session && !syncingRef.current) {
          syncingRef.current = true;
          
          // Always refresh to get a guaranteed-fresh access token
          const { data: { session: freshSession }, error } = await supabase.auth.refreshSession();
          
          if (error || !freshSession) {
            console.warn("Could not refresh Supabase session:", error?.message);
            await supabase.auth.signOut();
            syncingRef.current = false;
            return;
          }

          await handleSupabaseSync(freshSession.access_token);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const handleSupabaseSync = async (token: string) => {
    setIsLoading(true);
    try {
      const response = await authApi.supabaseLogin({ supabase_token: token });
      const { account, tokens } = response;
      
      setAuth(tokens.access, account);
      await finalizeLogin(tokens.access, account);
    } catch (error: any) {
      await supabase.auth.signOut();
      syncingRef.current = false;
      
      const msg = error?.response?.data?.details || error?.response?.data?.error || error?.message || "Login failed";
      console.warn("Supabase login failed:", msg);
      toast({ variant: "error", title: "Login Failed", description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const finalizeLogin = async (accessToken: string, account: any) => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    let hasPage = false;
    try {
      const pageResponse = await apiClient.get("/pages/me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (pageResponse.data && pageResponse.data.page_id) {
        hasPage = true;
        setPage(pageResponse.data);
      }
    } catch (e) {
      hasPage = false;
    }

    toast({
      variant: "success",
      title: hasPage ? "Welcome back!" : "Welcome!",
      description: hasPage ? "You've successfully logged in" : "Let's set up your profile",
    });

    if (hasPage) {
      router.replace("/feed");
    } else {
      router.replace("/onboarding");
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) throw error;
      // Browser will redirect to Google — loading state stays on
    } catch (error: any) {
      setIsLoading(false);
      toast({ variant: "error", title: "Google Login Error", description: error.message });
    }
  };

  const handleSendOtp = async () => {
    if (loginMethod === "phone" && !phone.match(/^\+[1-9]\d{1,14}$/)) {
      toast({
        variant: "error",
        title: "Invalid phone number",
        description: "Please enter a valid phone number with country code",
      });
      return;
    }

    if (loginMethod === "email" && !email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      toast({
        variant: "error",
        title: "Invalid email",
        description: "Please enter a valid email address",
      });
      return;
    }

    setIsLoading(true);
    try {
      if (loginMethod === "email") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
          }
        });
        if (error) throw error;
        toast({
          variant: "success",
          title: "Magic link sent",
          description: "Check your email for the login link",
        });
      } else {
        const response = await authApi.sendOtp({ phone });
        setVerificationId(response.verification_id);
        setStep("otp");
        toast({
          variant: "success",
          title: "OTP sent",
          description: "Check your phone for the verification code",
        });
      }
    } catch (error: any) {
      toast({
        variant: "error",
        title: "Error",
        description: error.message || "Failed to send OTP",
      });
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
          <div className="inline-flex items-center justify-center w-20 h-20 mb-4">
            <img src="/kudos_logo.svg" alt="Kudos" className="w-20 h-20" />
          </div>
          <h1 className="text-4xl font-black text-stone-900">
            Kudos
          </h1>
          <p className="text-stone-500 mt-2 font-medium">
            Login via Phone or Email
          </p>
        </div>

        {/* Card */}
        <Card className="p-8 bg-white border-2 border-stone-900 rounded-2xl neo-shadow">
          {step === "identifier" && (
            <div className="space-y-6">
              <div className="flex p-1 bg-stone-100 rounded-lg border-2 border-stone-900">
                <button
                  onClick={() => setLoginMethod("phone")}
                  className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${
                    loginMethod === "phone"
                      ? "bg-white text-stone-900 shadow-sm border border-stone-200"
                      : "text-stone-500 hover:text-stone-700"
                  }`}
                >
                  Phone
                </button>
                <button
                  onClick={() => setLoginMethod("email")}
                  className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${
                    loginMethod === "email"
                      ? "bg-white text-stone-900 shadow-sm border border-stone-200"
                      : "text-stone-500 hover:text-stone-700"
                  }`}
                >
                  Email
                </button>
              </div>

              <div className="text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-100 rounded-xl mb-3 border-2 border-stone-900">
                  {loginMethod === "phone" ? (
                    <Phone className="w-6 h-6 text-indigo-600" />
                  ) : (
                    <KeyRound className="w-6 h-6 text-indigo-600" />
                  )}
                </div>
                <h2 className="text-xl font-bold text-stone-900">
                  Enter your {loginMethod}
                </h2>
                <p className="text-stone-500 text-sm mt-1">
                  We'll send you a verification code
                </p>
              </div>

              <div>
                {loginMethod === "phone" ? (
                  <Input
                    type="tel"
                    placeholder="+1234567890"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={isLoading}
                    onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
                    className="bg-white border-2 border-stone-300 text-stone-900 placeholder:text-stone-400 h-12 text-lg focus:border-indigo-500 focus:ring-indigo-500/20 rounded-lg"
                  />
                ) : (
                  <Input
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
                    className="bg-white border-2 border-stone-300 text-stone-900 placeholder:text-stone-400 h-12 text-lg focus:border-indigo-500 focus:ring-indigo-500/20 rounded-lg"
                  />
                )}
                <p className="text-xs text-stone-500 mt-2 font-medium">
                  {loginMethod === "phone"
                    ? "Include country code (e.g., +1 for US)"
                    : "Use your primary email address"}
                </p>
              </div>

              <Button
                onClick={handleSendOtp}
                disabled={isLoading || (loginMethod === "phone" ? !phone : !email)}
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

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t-2 border-stone-100"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-3 text-stone-500 font-bold">Or continue with</span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full h-12 border-2 border-stone-900 hover:bg-stone-50 text-stone-900 font-bold neo-shadow-sm transition-all flex items-center justify-center"
              >
                <Chrome className="w-5 h-5 mr-3 text-indigo-600" />
                Login with Google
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
                    setStep("identifier");
                    setCode("");
                  }}
                  variant="ghost"
                  className="w-full text-stone-500 hover:text-stone-900 hover:bg-stone-100 font-medium"
                  disabled={isLoading}
                >
                  Use a different {loginMethod}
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
