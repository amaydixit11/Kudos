"use client";

import { useState, useEffect } from "react";
import { useCreatePage, useCheckUsername } from "@/lib/queries";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";
import { CheckCircle, XCircle, Loader2, User, AtSign, FileText, Sparkles, ArrowRight } from "lucide-react";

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
    <div className="min-h-screen flex items-center justify-center p-4 bg-stone-100 relative overflow-hidden">
      {/* Subtle background pattern */}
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
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-600 rounded-2xl mb-4 border-2 border-stone-900 neo-shadow">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-black text-stone-900">Create Your Profile</h1>
          <p className="text-stone-500 mt-2 font-medium">One last step to join Kudos</p>
        </div>

        <Card className="p-8 bg-white border-2 border-stone-900 rounded-2xl neo-shadow">
          <div className="space-y-5">
            {/* Username */}
            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-stone-700 mb-2">
                <AtSign className="w-4 h-4 text-indigo-600" />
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
                  className={`bg-white border-2 text-stone-900 placeholder:text-stone-400 h-12 pr-10 rounded-lg ${
                    isUsernameAvailable
                      ? "border-green-500 focus:border-green-500 focus:ring-green-500/20"
                      : isUsernameTaken
                      ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                      : "border-stone-300 focus:border-indigo-500 focus:ring-indigo-500/20"
                  }`}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {isCheckingUsername && (
                    <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
                  )}
                  {isUsernameAvailable && (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  )}
                  {isUsernameTaken && (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
              </div>
              <p className="text-xs text-stone-500 mt-1.5 font-medium">
                3-30 characters, lowercase, numbers and underscores only
              </p>
            </div>

            {/* Display Name */}
            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-stone-700 mb-2">
                <User className="w-4 h-4 text-indigo-600" />
                Display Name
              </label>
              <Input
                type="text"
                placeholder="John Doe"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="bg-white border-2 border-stone-300 text-stone-900 placeholder:text-stone-400 h-12 focus:border-indigo-500 focus:ring-indigo-500/20 rounded-lg"
              />
            </div>

            {/* Bio */}
            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-stone-700 mb-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                Bio <span className="text-stone-400 font-normal">(Optional)</span>
              </label>
              <textarea
                placeholder="Tell us about yourself..."
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 500))}
                className="w-full px-4 py-3 bg-white border-2 border-stone-300 rounded-lg text-stone-900 placeholder:text-stone-400 resize-none focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all font-medium"
                rows={3}
              />
              <p className="text-xs text-stone-500 mt-1.5 text-right font-medium">
                {bio.length}/500
              </p>
            </div>

            <Button
              onClick={handleCreateProfile}
              disabled={isPending || !isUsernameAvailable || !displayName}
              className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-lg border-2 border-stone-900 neo-shadow-sm transition-all mt-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  Create Profile
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Token Teaser */}
        <div className="mt-6 p-4 bg-indigo-50 rounded-xl border-2 border-stone-900 text-center">
          <p className="text-sm text-stone-600 font-medium">
            You'll receive <span className="text-indigo-600 font-black">100 tokens</span> free to start your journey
          </p>
        </div>
      </div>
    </div>
  );
}