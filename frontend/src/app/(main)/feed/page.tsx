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
      <div className="container-main max-w-2xl py-8 space-y-4">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-lg" />
        ))}
      </div>
    );
  }

  if (currentFeed.isError) {
    return (
      <div className="container-main max-w-2xl py-8">
        <div className="text-center p-8 bg-destructive/10 rounded-lg">
          <p className="text-destructive">
            Failed to load feed. Please try again.
          </p>
        </div>
      </div>
    );
  }

  const posts = currentFeed.data?.pages.flatMap((page) => page.posts) || [];

  return (
    <div className="container-main max-w-2xl py-8">
      {isAuthenticated && (
        <div className="mb-6">
          <PostComposer />
        </div>
      )}

      <Tabs
        value={feedType}
        onValueChange={(v) => setFeedType(v as any)}
        className="mb-6"
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="global">Global</TabsTrigger>
          {isAuthenticated && (
            <TabsTrigger value="personalized">For You</TabsTrigger>
          )}
          <TabsTrigger value="trending">Trending</TabsTrigger>
        </TabsList>

        <TabsContent value="global" className="space-y-4 mt-6">
          {posts.length === 0 ? (
            <div className="text-center p-8 bg-muted rounded-lg">
              <p className="text-muted-foreground">
                No posts yet. Be the first to post!
              </p>
            </div>
          ) : (
            posts.map((post) => <PostCard key={post.post_id} post={post} />)
          )}
        </TabsContent>

        {isAuthenticated && (
          <TabsContent value="personalized" className="space-y-4 mt-6">
            {posts.length === 0 ? (
              <div className="text-center p-8 bg-muted rounded-lg">
                <p className="text-muted-foreground">
                  No personalized posts yet. Start engaging with content!
                </p>
              </div>
            ) : (
              posts.map((post) => <PostCard key={post.post_id} post={post} />)
            )}
          </TabsContent>
        )}

        <TabsContent value="trending" className="space-y-4 mt-6">
          {posts.length === 0 ? (
            <div className="text-center p-8 bg-muted rounded-lg">
              <p className="text-muted-foreground">
                No trending posts right now.
              </p>
            </div>
          ) : (
            posts.map((post) => <PostCard key={post.post_id} post={post} />)
          )}
        </TabsContent>
      </Tabs>

      {currentFeed.hasNextPage && (
        <div ref={ref} className="h-20 flex items-center justify-center">
          {currentFeed.isFetchingNextPage ? (
            <Skeleton className="h-12 w-12 rounded-full" />
          ) : null}
        </div>
      )}
    </div>
  );
}
