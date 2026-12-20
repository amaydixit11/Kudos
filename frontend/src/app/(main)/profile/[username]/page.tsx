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
import { Edit2, Coins, Calendar, Users, FileText, Loader2, Save, X, UserMinus, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/queries";
import { WATCH_ONLY } from "@/lib/utils/constants";
import { postsApi } from "@/lib/api/endpoints/posts.api";
import { useQuery } from "@tanstack/react-query";
import { useFollow, useFollowStatus, useUnfollow } from "@/lib/queries/hooks/useFollows";

export default function ProfilePage() {
  const params = useParams();
  const username = params.username as string;
  const { user, isLoading: isAuthLoading } = useAuth();
  
  const { data: page, isLoading: isLoadingPage } = usePageByUsername(username);
  const { data: postsData, isLoading: isLoadingPosts } = useQuery({
    queryKey: ["posts", "user", username],
    queryFn: () => postsApi.getUserPosts(username),
    enabled: !!username,
  });
  const { mutate: updatePage, isPending: isUpdating } = useUpdatePage();
  
  // Follow hooks
  const { data: followStatus, isLoading: isLoadingFollowStatus } = useFollowStatus(username);
  const { mutate: follow, isPending: isFollowing } = useFollow(username);
  const { mutate: unfollow, isPending: isUnfollowing } = useUnfollow(username);
  const isPendingFollow = isFollowing || isUnfollowing;

  const { toast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");

  const posts = postsData?.posts || [];
  const isOwnProfile = user?.account_id === page?.account_id;

  const handleEditClick = () => {
    if (page) {
      setDisplayName(page.display_name);
      setBio(page.bio || "");
      setIsEditing(true);
    }
  };
  
  const handleFollowToggle = () => {
    if (followStatus?.is_following) {
      unfollow(undefined, {
        onSuccess: () => {
          toast({ variant: "success", title: "Unfollowed successfully" });
        },
        onError: () => toast({ variant: "error", title: "Failed to unfollow" })
      });
    } else {
      follow(undefined, {
        onSuccess: () => {
          toast({ variant: "success", title: "Followed successfully" });
        },
        onError: () => toast({ variant: "error", title: "Failed to follow" })
      });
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

  if (isLoadingPage || isAuthLoading) {
    return (
      <div className="py-8 space-y-4">
        <Skeleton className="h-48 bg-stone-200 border-2 border-stone-300" />
        <Skeleton className="h-64 bg-stone-200 border-2 border-stone-300" />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="py-8">
        <Card className="p-12 text-center bg-white border-2 border-stone-900">
          <div className="w-16 h-16 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto mb-4 border-2 border-stone-900">
            <Users className="w-8 h-8 text-stone-400" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 mb-2">User not found</h2>
          <p className="text-stone-500">This profile doesn't exist or has been removed.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="py-6 space-y-6">
      {/* Profile Header */}
      <Card className="overflow-hidden bg-white border-2 border-stone-900">
        {/* Banner */}
        <div className="h-32 bg-indigo-600" />
        
        <div className="p-6 -mt-12">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Avatar */}
            {page.avatar_url ? (
              <img
                src={page.avatar_url}
                alt={page.username}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-stone-900"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-indigo-600 flex items-center justify-center border-4 border-stone-900">
                <span className="text-4xl font-black text-white">
                  {page.display_name?.charAt(0).toUpperCase()}
                </span>
              </div>
            )}

            <div className="flex-1">
              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">
                      Display Name
                    </label>
                    <Input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="bg-white border-2 border-stone-300 text-stone-900 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value.slice(0, 500))}
                      className="w-full px-4 py-3 bg-white border-2 border-stone-300 rounded-lg text-stone-900 resize-none focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                      rows={3}
                    />
                    <p className="text-xs text-stone-500 mt-1 font-medium">{bio.length}/500</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleSaveProfile}
                      disabled={isUpdating}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900"
                    >
                      {isUpdating ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4 mr-2" />
                      )}
                      Save
                    </Button>
                    <Button
                      onClick={() => setIsEditing(false)}
                      variant="outline"
                      className="border-2 border-stone-300 text-stone-600 font-medium"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between">
                    <div>
                      <h1 className="text-2xl font-black text-stone-900">{page.display_name}</h1>
                      <p className="text-stone-500 font-medium">@{page.username}</p>
                    </div>
                    {WATCH_ONLY ? null : isOwnProfile ? (
                      <Button
                        onClick={handleEditClick}
                        variant="outline"
                        size="sm"
                        className="border-2 border-stone-900 text-stone-700 hover:bg-stone-100 font-bold"
                      >
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                    ) : (
                      <Button
                        onClick={handleFollowToggle}
                        disabled={isPendingFollow || isLoadingFollowStatus}
                        variant={followStatus?.is_following ? "outline" : "default"}
                        size="sm"
                        className={`font-bold border-2 border-stone-900 ${
                          followStatus?.is_following 
                            ? "bg-white text-stone-700 hover:bg-stone-100" 
                            : "bg-stone-900 text-white hover:bg-stone-800"
                        }`}
                      >
                        {isPendingFollow ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : followStatus?.is_following ? (
                          <UserMinus className="w-4 h-4 mr-2" />
                        ) : (
                          <UserPlus className="w-4 h-4 mr-2" />
                        )}
                        {followStatus?.is_following ? "Unfollow" : "Follow"}
                      </Button>
                    )}
                  </div>

                  {page.bio && (
                    <p className="mt-4 text-stone-600 leading-relaxed">{page.bio}</p>
                  )}

                  {/* Stats */}
                  <div className="mt-6 flex flex-wrap gap-6">
                    <div className="flex items-center gap-2 text-stone-500">
                      <FileText className="w-4 h-4" />
                      <span className="font-bold text-stone-900">{page.posts_count}</span>
                      <span>Posts</span>
                    </div>
                    <div className="flex items-center gap-2 text-stone-500">
                      <Users className="w-4 h-4" />
                      <span className="font-bold text-stone-900">{page.followers_count}</span>
                      <span>Followers</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold text-indigo-600">{page.total_tokens_earned.toFixed(1)}</span>
                      <span className="text-stone-500">Earned</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Posts Section */}
      <div>
        <h2 className="text-xl font-black text-stone-900 mb-4">Posts</h2>
        {isLoadingPosts ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-48 bg-stone-200 border-2 border-stone-300" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <Card className="p-12 text-center bg-white border-2 border-stone-900">
            <div className="w-16 h-16 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto mb-4 border-2 border-stone-900">
              <FileText className="w-8 h-8 text-stone-400" />
            </div>
            <p className="text-stone-500 font-medium">No posts yet</p>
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
