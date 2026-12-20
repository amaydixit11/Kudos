"use client";

import {
  useGlobalFeed,
  usePersonalizedFeed,
  useTrendingFeed,
} from "@/lib/queries";
import { PostCard } from "@/components/post/post-card";
import { useInView } from "react-intersection-observer";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/queries";
import { PostComposer } from "@/components/post/post-composer";
import { Flame, Globe, Sparkles, TrendingUp, AlertCircle, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WATCH_ONLY } from "@/lib/utils/constants";

export default function FeedPage() {
  const { isAuthenticated } = useAuth();
  const [feedType, setFeedType] = useState<
    "global" | "personalized" | "trending" | "following"
  >("global");
  const { ref, inView } = useInView();

  const globalFeed = useGlobalFeed();
  const personalizedFeed = usePersonalizedFeed();
  const trendingFeed = useTrendingFeed();
  
  // TODO: Implement useFollowingFeed hook when backend is ready
  const followingFeed = {
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: () => {},
      data: { pages: [] }
  };

  const currentFeed =
    feedType === "global"
      ? globalFeed
      : feedType === "personalized"
      ? personalizedFeed
      : feedType === "trending" 
      ? trendingFeed
      : followingFeed;

  useEffect(() => {
    if (inView && currentFeed.hasNextPage && !currentFeed.isFetchingNextPage) {
      currentFeed.fetchNextPage();
    }
  }, [inView, currentFeed]);

  if (currentFeed.isLoading) {
    return (
      <div className="py-8 space-y-4">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl bg-stone-200 border-2 border-stone-300" />
        ))}
      </div>
    );
  }

  if (currentFeed.isError) {
    return (
      <div className="py-8">
        <div className="text-center p-8 bg-red-50 border-2 border-stone-900 rounded-xl">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <p className="text-red-600 font-bold">
            Failed to load feed. Please try again.
          </p>
        </div>
      </div>
    );
  }

  const posts = currentFeed.data?.pages.flatMap((page: any) => page.posts) || [];

  return (
    <div className="py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-stone-900">Feed</h1>
      </div>

      {/* Post Composer */}
      {isAuthenticated && !WATCH_ONLY && (
        <div className="mb-6">
          <PostComposer />
        </div>
      )}

      {/* Feed Tabs */}
      <Tabs
        value={feedType}
        onValueChange={(v) => setFeedType(v as any)}
        className="mb-6"
      >
        {!WATCH_ONLY && <TabsList className="grid w-full grid-cols-4 bg-stone-100 border-2 border-stone-900 p-1 rounded-xl h-auto">
          <TabsTrigger 
            value="global" 
            className="rounded-lg py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:border-2 data-[state=active]:border-stone-900 transition-all font-medium"
          >
            <Globe className="w-4 h-4 md:mr-2" />
            <span className="hidden md:inline">Global</span>
          </TabsTrigger>
          <TabsTrigger 
            value="trending"
            className="rounded-lg py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:border-2 data-[state=active]:border-stone-900 transition-all font-medium"
          >
            <TrendingUp className="w-4 h-4 md:mr-2" />
            <span className="hidden md:inline">Trending</span>
          </TabsTrigger>
           {isAuthenticated && (
            <>
                <TabsTrigger 
                    value="following"
                    className="rounded-lg py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:border-2 data-[state=active]:border-stone-900 transition-all font-medium"
                >
                    <Users className="w-4 h-4 md:mr-2" />
                    <span className="hidden md:inline">Following</span>
                </TabsTrigger>
                <TabsTrigger 
                    value="personalized"
                    className="rounded-lg py-2 data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:border-2 data-[state=active]:border-stone-900 transition-all font-medium"
                >
                    <Sparkles className="w-4 h-4 md:mr-2" />
                    <span className="hidden md:inline">For You</span>
                </TabsTrigger>
            </>
          )}
        </TabsList>}

        <TabsContent value="global" className="space-y-4 mt-6">
          {posts.length === 0 ? (
            <EmptyState type="global" />
          ) : (
            posts.map((post: any) => <PostCard key={post.post_id} post={post} />)
          )}
        </TabsContent>

        <TabsContent value="trending" className="space-y-4 mt-6">
          {posts.length === 0 ? (
            <EmptyState type="trending" />
          ) : (
            posts.map((post: any) => <PostCard key={post.post_id} post={post} />)
          )}
        </TabsContent>

        {isAuthenticated && (
          <>
             <TabsContent value="following" className="space-y-4 mt-6">
                 {/* TODO: Connect to real data when backend is ready */}
              <div className="text-center py-16 px-8 bg-white border-2 border-stone-900 rounded-2xl">
                 <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 text-blue-600 rounded-2xl mb-4 border-2 border-stone-900">
                    <Users className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-stone-900 mb-2">Following Feed</h3>
                  <p className="text-stone-500 mb-4">See posts from people you follow.</p>
                   <Button variant="outline" className="border-2 border-stone-900 font-bold">
                    Use Global Feed for now
                   </Button>
              </div>
            </TabsContent>
            
            <TabsContent value="personalized" className="space-y-4 mt-6">
              {posts.length === 0 ? (
                <EmptyState type="personalized" />
              ) : (
                posts.map((post: any) => <PostCard key={post.post_id} post={post} />)
              )}
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Infinite scroll trigger */}
      {currentFeed.hasNextPage && (
        <div ref={ref} className="h-20 flex items-center justify-center">
          {currentFeed.isFetchingNextPage && (
            <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
          )}
        </div>
      )}
    </div>
  );
}

function EmptyState({ type }: { type: "global" | "personalized" | "trending" | "following" }) {
  const config = {
    global: {
      icon: Globe,
      title: "No posts yet",
      description: "Be the first to share something!",
      color: "bg-indigo-100 text-indigo-600",
    },
    personalized: {
      icon: Sparkles,
      title: "No personalized posts",
      description: "Start engaging with content to get recommendations.",
      color: "bg-violet-100 text-violet-600",
    },
    trending: {
      icon: Flame,
      title: "Nothing trending",
      description: "Check back later for hot content.",
      color: "bg-amber-100 text-amber-600",
    },
     following: {
      icon: Users,
      title: "Not following anyone",
      description: "Follow creators to see their posts here.",
      color: "bg-blue-100 text-blue-600",
    },
  };

  const { icon: Icon, title, description, color } = config[type];

  return (
    <div className="text-center py-16 px-8 bg-white border-2 border-stone-900 rounded-2xl">
      <div className={`inline-flex items-center justify-center w-16 h-16 ${color} rounded-2xl mb-4 border-2 border-stone-900`}>
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold text-stone-900 mb-2">{title}</h3>
      <p className="text-stone-500">{description}</p>
    </div>
  );
}
