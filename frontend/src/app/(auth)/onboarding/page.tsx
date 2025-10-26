"use client";

import { useState, useEffect } from "react";
import { useCreatePage, useCheckUsername } from "@/lib/queries";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";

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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="w-full max-w-md p-8 shadow-lg">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary">
            Create Your Profile
          </h1>
          <p className="text-muted-foreground mt-2">Complete your Kudos profile</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Username</label>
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
                className={`${
                  isUsernameAvailable
                    ? "border-green-500"
                    : isUsernameTaken
                    ? "border-red-500"
                    : ""
                }`}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {isCheckingUsername && (
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                )}
                {isUsernameAvailable && (
                  <CheckCircle className="w-4 h-4 text-green-500" />
                )}
                {isUsernameTaken && (
                  <XCircle className="w-4 h-4 text-red-500" />
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              3-30 characters, lowercase, numbers and underscores only
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Display Name
            </label>
            <Input
              type="text"
              placeholder="John Doe"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Bio (Optional)
            </label>
            <textarea
              placeholder="Tell us about yourself"
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 500))}
              className="w-full px-3 py-2 border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary"
              rows={3}
            />
            <p className="text-xs text-muted-foreground mt-1">
              {bio.length}/500 characters
            </p>
          </div>

          <Button
            onClick={handleCreateProfile}
            disabled={isPending || !isUsernameAvailable || !displayName}
            className="w-full"
          >
            {isPending ? "Creating..." : "Create Profile"}
          </Button>
        </div>
      </Card>
    </div>
  );
}