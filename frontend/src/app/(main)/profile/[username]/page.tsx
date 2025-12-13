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
import { Edit2, Coins, Calendar, Users, FileText, Loader2, Save, X } from "lucide-react";
import { useAuth } from "@/lib/queries";
import { postsApi } from "@/lib/api/endpoints/posts.api";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";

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
        <Skeleton className="h-48 bg-slate-800/50" />
        <Skeleton className="h-64 bg-slate-800/50" />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="py-8">
        <Card className="p-12 text-center bg-slate-900/50 border-slate-800">
          <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-slate-500" />
          </div>
          <h2 className="text-xl font-semibold text-white mb-2">User not found</h2>
          <p className="text-slate-400">This profile doesn't exist or has been removed.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="py-6 space-y-6">
      {/* Profile Header */}
      <Card className="overflow-hidden bg-slate-900/50 border-slate-800">
        {/* Banner */}
        <div className="h-32 bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600" />
        
        <div className="p-6 -mt-12">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Avatar */}
            {page.avatar_url ? (
              <img
                src={page.avatar_url}
                alt={page.username}
                className="w-24 h-24 rounded-2xl object-cover ring-4 ring-slate-900 shadow-xl"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center ring-4 ring-slate-900 shadow-xl">
                <span className="text-4xl font-bold text-white">
                  {page.display_name?.charAt(0).toUpperCase()}
                </span>
              </div>
            )}

            <div className="flex-1">
              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Display Name
                    </label>
                    <Input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="bg-slate-800/50 border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value.slice(0, 500))}
                      className="w-full px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-lg text-white resize-none focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                      rows={3}
                    />
                    <p className="text-xs text-slate-500 mt-1">{bio.length}/500</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleSaveProfile}
                      disabled={isUpdating}
                      className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white"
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
                      className="border-slate-700 text-slate-300"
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
                      <h1 className="text-2xl font-bold text-white">{page.display_name}</h1>
                      <p className="text-slate-400">@{page.username}</p>
                    </div>
                    {isOwnProfile && (
                      <Button
                        onClick={handleEditClick}
                        variant="outline"
                        size="sm"
                        className="border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800"
                      >
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                    )}
                  </div>

                  {page.bio && (
                    <p className="mt-4 text-slate-300 leading-relaxed">{page.bio}</p>
                  )}

                  {/* Stats */}
                  <div className="mt-6 flex flex-wrap gap-6">
                    <div className="flex items-center gap-2 text-slate-400">
                      <FileText className="w-4 h-4" />
                      <span className="font-semibold text-white">{page.posts_count}</span>
                      <span>Posts</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-400">
                      <Users className="w-4 h-4" />
                      <span className="font-semibold text-white">{page.followers_count}</span>
                      <span>Followers</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-teal-400" />
                      <span className="font-semibold text-teal-400">{page.total_tokens_earned.toFixed(1)}</span>
                      <span className="text-slate-400">Earned</span>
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
        <h2 className="text-xl font-bold text-white mb-4">Posts</h2>
        {isLoadingPosts ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-48 bg-slate-800/50" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <Card className="p-12 text-center bg-slate-900/50 border-slate-800">
            <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-slate-500" />
            </div>
            <p className="text-slate-400">No posts yet</p>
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
