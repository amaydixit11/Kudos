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
import { Flame, Globe, Sparkles, TrendingUp, AlertCircle, Loader2 } from "lucide-react";

export default function FeedPage() {
  const { isAuthenticated } = useAuth();
  const [feedType, setFeedType] = useState<
    "global" | "personalized" | "trending"
  >("global");
  const { ref, inView } = useInView();

  const globalFeed = useGlobalFeed();
  const personalizedFeed = usePersonalizedFeed();
  const trendingFeed = useTrendingFeed();

  const currentFeed =
    feedType === "global"
      ? globalFeed
      : feedType === "personalized"
      ? personalizedFeed
      : trendingFeed;

  useEffect(() => {
    if (inView && currentFeed.hasNextPage && !currentFeed.isFetchingNextPage) {
      currentFeed.fetchNextPage();
    }
  }, [inView, currentFeed]);

  if (currentFeed.isLoading) {
    return (
      <div className="py-8 space-y-4">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl bg-slate-800/50" />
        ))}
      </div>
    );
  }

  if (currentFeed.isError) {
    return (
      <div className="py-8">
        <div className="text-center p-8 bg-red-500/10 border border-red-500/20 rounded-xl">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-red-400 font-medium">
            Failed to load feed. Please try again.
          </p>
        </div>
      </div>
    );
  }

  const posts = currentFeed.data?.pages.flatMap((page) => page.posts) || [];

  return (
    <div className="py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Feed</h1>
      </div>

      {/* Post Composer */}
      {isAuthenticated && (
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
        <TabsList className="grid w-full grid-cols-3 bg-slate-800/50 border border-slate-700/50 p-1 rounded-xl">
          <TabsTrigger 
            value="global" 
            className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-emerald-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all"
          >
            <Globe className="w-4 h-4 mr-2" />
            Global
          </TabsTrigger>
          {isAuthenticated && (
            <TabsTrigger 
              value="personalized"
              className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-emerald-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              For You
            </TabsTrigger>
          )}
          <TabsTrigger 
            value="trending"
            className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-emerald-500 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all"
          >
            <TrendingUp className="w-4 h-4 mr-2" />
            Trending
          </TabsTrigger>
        </TabsList>

        <TabsContent value="global" className="space-y-4 mt-6">
          {posts.length === 0 ? (
            <EmptyState type="global" />
          ) : (
            posts.map((post) => <PostCard key={post.post_id} post={post} />)
          )}
        </TabsContent>

        {isAuthenticated && (
          <TabsContent value="personalized" className="space-y-4 mt-6">
            {posts.length === 0 ? (
              <EmptyState type="personalized" />
            ) : (
              posts.map((post) => <PostCard key={post.post_id} post={post} />)
            )}
          </TabsContent>
        )}

        <TabsContent value="trending" className="space-y-4 mt-6">
          {posts.length === 0 ? (
            <EmptyState type="trending" />
          ) : (
            posts.map((post) => <PostCard key={post.post_id} post={post} />)
          )}
        </TabsContent>
      </Tabs>

      {/* Infinite scroll trigger */}
      {currentFeed.hasNextPage && (
        <div ref={ref} className="h-20 flex items-center justify-center">
          {currentFeed.isFetchingNextPage && (
            <Loader2 className="w-6 h-6 text-teal-400 animate-spin" />
          )}
        </div>
      )}
    </div>
  );
}

function EmptyState({ type }: { type: "global" | "personalized" | "trending" }) {
  const config = {
    global: {
      icon: Globe,
      title: "No posts yet",
      description: "Be the first to share something!",
    },
    personalized: {
      icon: Sparkles,
      title: "No personalized posts",
      description: "Start engaging with content to get recommendations.",
    },
    trending: {
      icon: Flame,
      title: "Nothing trending",
      description: "Check back later for hot content.",
    },
  };

  const { icon: Icon, title, description } = config[type];

  return (
    <div className="text-center py-16 px-8 bg-slate-800/30 border border-slate-700/50 rounded-2xl">
      <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-800 rounded-2xl mb-4">
        <Icon className="w-8 h-8 text-slate-500" />
      </div>
      <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
      <p className="text-slate-400">{description}</p>
    </div>
  );
}
