"use client";

import { useState, useEffect } from "react";
import { useCreatePage, useCheckUsername } from "@/lib/queries";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";
import { CheckCircle, XCircle, Loader2, User, AtSign, FileText, Sparkles } from "lucide-react";

export default function OnboardingPage() {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [debouncedUsername, setDebouncedUsername] = useState("");

  const { mutate: createPage, isPending } = useCreatePage();
  const { data: usernameCheck, isLoading: isCheckingUsername } =
    useCheckUsername(debouncedUsername);
  const { toast } = useToast();
  const router = useRouter();

  // Debounce username check
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUsername(username);
    }, 500);

    return () => clearTimeout(timer);
  }, [username]);

  const isUsernameAvailable = username.length >= 3 && usernameCheck?.available;
  const isUsernameTaken =
    username.length >= 3 && usernameCheck?.available === false;

  const handleCreateProfile = () => {
    if (!username || !displayName) {
      toast({
        variant: "error",
        title: "Missing fields",
        description: "Please fill in all required fields",
      });
      return;
    }

    if (!isUsernameAvailable) {
      toast({
        variant: "error",
        title: "Username unavailable",
        description: "Please choose a different username",
      });
      return;
    }

    createPage(
      {
        username,
        display_name: displayName,
        bio: bio || undefined,
      },
      {
        onSuccess: () => {
          toast({
            variant: "success",
            title: "Profile created",
            description: "Welcome to Kudos!",
          });
          router.push("/feed");
        },
        onError: (error) => {
          if (error instanceof ApiError) {
            toast({
              variant: "error",
              title: "Error",
              description: error.message,
            });
          } else {
            toast({
              variant: "error",
              title: "Error",
              description: "Failed to create profile",
            });
          }
        },
      }
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-teal-950 via-slate-900 to-slate-950 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-teal-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-emerald-500/20 rounded-full blur-3xl animate-pulse delay-1000" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-2xl mb-4 shadow-lg shadow-teal-500/25">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Create Your Profile</h1>
          <p className="text-slate-400 mt-2">One last step to join Kudos</p>
        </div>

        <Card className="p-8 bg-slate-900/80 backdrop-blur-xl border-slate-700/50 shadow-2xl">
          <div className="space-y-5">
            {/* Username */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-300 mb-2">
                <AtSign className="w-4 h-4 text-teal-400" />
                Username
              </label>
              <div className="relative">
                <Input
                  type="text"
                  placeholder="johndoe"
                  value={username}
                  onChange={(e) => {
                    const value = e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9_]/g, "");
                    setUsername(value);
                  }}
                  className={`bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 h-12 pr-10 focus:ring-teal-500/20 ${
                    isUsernameAvailable
                      ? "border-emerald-500 focus:border-emerald-500"
                      : isUsernameTaken
                      ? "border-red-500 focus:border-red-500"
                      : "focus:border-teal-500"
                  }`}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {isCheckingUsername && (
                    <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                  )}
                  {isUsernameAvailable && (
                    <CheckCircle className="w-5 h-5 text-emerald-500" />
                  )}
                  {isUsernameTaken && (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                3-30 characters, lowercase, numbers and underscores only
              </p>
            </div>

            {/* Display Name */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-300 mb-2">
                <User className="w-4 h-4 text-teal-400" />
                Display Name
              </label>
              <Input
                type="text"
                placeholder="John Doe"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 h-12 focus:border-teal-500 focus:ring-teal-500/20"
              />
            </div>

            {/* Bio */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-300 mb-2">
                <FileText className="w-4 h-4 text-teal-400" />
                Bio <span className="text-slate-500 font-normal">(Optional)</span>
              </label>
              <textarea
                placeholder="Tell us about yourself..."
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 500))}
                className="w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg text-white placeholder:text-slate-500 resize-none focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 transition-all"
                rows={3}
              />
              <p className="text-xs text-slate-500 mt-1.5 text-right">
                {bio.length}/500
              </p>
            </div>

            <Button
              onClick={handleCreateProfile}
              disabled={isPending || !isUsernameAvailable || !displayName}
              className="w-full h-12 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold text-lg shadow-lg shadow-teal-500/25 transition-all duration-300 mt-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Profile"
              )}
            </Button>
          </div>
        </Card>

        {/* Token Teaser */}
        <div className="mt-6 p-4 bg-slate-800/50 backdrop-blur rounded-xl border border-slate-700/50 text-center">
          <p className="text-sm text-slate-400">
            You'll receive <span className="text-teal-400 font-semibold">100 tokens</span> to start your journey
          </p>
        </div>
      </div>
    </div>
  );
}