"use client";

import { usePost } from "@/lib/queries";
import { useParams } from "next/navigation";
import { PostCard } from "@/components/post/post-card";
import { CommentList } from "@/components/comment/comment-list";
import { CommentForm } from "@/components/comment/comment-form";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { WATCH_ONLY } from "@/lib/utils/constants";

export default function PostPage() {
  const params = useParams();
  const postId = params.id as string;
  const { data: post, isLoading } = usePost(postId);

  if (isLoading) {
    return (
      <div className="container-main max-w-2xl py-8">
        <Skeleton className="h-64 rounded-xl bg-stone-200 border-2 border-stone-300" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container-main max-w-2xl py-8">
        <Card className="p-8 text-center bg-white border-2 border-stone-900">
          <p className="text-stone-500 font-medium">Post not found</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="container-main max-w-2xl py-8 space-y-6">
      <PostCard post={post} />

      <Card className="p-6 bg-white border-2 border-stone-900 rounded-xl">
        <h2 className="text-xl font-black text-stone-900 mb-6">Comments</h2>
        {!WATCH_ONLY && <CommentForm postId={postId} />}
        <CommentList postId={postId} />
      </Card>
    </div>
  );
}
