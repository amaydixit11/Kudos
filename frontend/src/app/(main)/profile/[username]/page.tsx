"use client";

import { usePageByUsername, useUpdatePage } from "@/lib/queries";
import { useParams } from "next/navigation";
import { PostCard } from "@/components/post/post-card";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { useToast } from "@/lib/stores";
import { Edit2, Coins } from "lucide-react";
import { useAuth } from "@/lib/queries";
import { postsApi } from "@/lib/api/endpoints/posts.api";
import { useQuery } from "@tanstack/react-query";

export default function ProfilePage() {
  const params = useParams();
  const username = params.username as string;
  const { user } = useAuth();
  const { data: page, isLoading: isLoadingPage } = usePageByUsername(username);
  const { data: postsData, isLoading: isLoadingPosts } = useQuery({
    queryKey: ["posts", "user", username],
    queryFn: () => postsApi.getUserPosts(username),
    enabled: !!username,
  });
  const { mutate: updatePage, isPending: isUpdating } = useUpdatePage();
  const { toast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");

  const posts = postsData?.posts || [];
  const isOwnProfile = user?.account_id === page?.page_id;

  const handleEditClick = () => {
    if (page) {
      setDisplayName(page.display_name);
      setBio(page.bio || "");
      setIsEditing(true);
    }
  };

  const handleSaveProfile = () => {
    updatePage(
      { display_name: displayName, bio: bio || undefined },
      {
        onSuccess: () => {
          setIsEditing(false);
          toast({
            variant: "success",
            title: "Profile updated",
            description: "Your changes have been saved",
          });
        },
        onError: (error: any) => {
          toast({
            variant: "error",
            title: "Error",
            description: error.message || "Failed to update profile",
          });
        },
      }
    );
  };

  if (isLoadingPage) {
    return (
      <div className="container-main max-w-4xl py-8">
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="container-main max-w-4xl py-8">
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">User not found</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="container-main max-w-4xl py-8 space-y-8">
      <Card className="p-8">
        <div className="flex gap-6 items-start">
          {page.avatar_url && (
            <img
              src={page.avatar_url}
              alt={page.username}
              className="w-24 h-24 rounded-full object-cover"
            />
          )}

          <div className="flex-1">
            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Display Name
                  </label>
                  <Input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Bio</label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, 500))}
                    className="w-full px-4 py-2 border border-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary"
                    rows={3}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {bio.length}/500
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={handleSaveProfile}
                    disabled={isUpdating}
                    className="flex-1"
                  >
                    {isUpdating ? "Saving..." : "Save Changes"}
                  </Button>
                  <Button
                    onClick={() => setIsEditing(false)}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between">
                  <div>
                    <h1 className="text-3xl font-bold">{page.display_name}</h1>
                    <p className="text-muted-foreground">@{page.username}</p>
                  </div>
                  {isOwnProfile && (
                    <Button
                      onClick={handleEditClick}
                      variant="outline"
                      size="sm"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Profile
                    </Button>
                  )}
                </div>

                {page.bio && <p className="mt-4 text-foreground">{page.bio}</p>}

                <div className="mt-6 flex gap-6 text-sm">
                  <div>
                    <p className="font-bold text-lg">{page.posts_count}</p>
                    <p className="text-muted-foreground">Posts</p>
                  </div>
                  <div>
                    <p className="font-bold text-lg">{page.followers_count}</p>
                    <p className="text-muted-foreground">Followers</p>
                  </div>
                  <div>
                    <p className="font-bold text-lg text-primary flex items-center gap-1">
                      <Coins className="w-5 h-5" />
                      {page.total_tokens_earned.toFixed(1)}
                    </p>
                    <p className="text-muted-foreground">Tokens Earned</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </Card>

      <div>
        <h2 className="text-2xl font-bold mb-4">Posts</h2>
        {isLoadingPosts ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-lg" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No posts yet</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {posts.map((post: any) => (
              <PostCard key={post.post_id} post={post} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
