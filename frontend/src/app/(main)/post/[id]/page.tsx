"use client";

import { usePost } from "@/lib/queries";
import { useParams } from "next/navigation";
import { PostCard } from "@/components/post/post-card";
import { CommentList } from "@/components/comment/comment-list";
import { CommentForm } from "@/components/comment/comment-form";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export default function PostPage() {
  const params = useParams();
  const postId = params.id as string;
  const { data: post, isLoading } = usePost(postId);

  if (isLoading) {
    return (
      <div className="container-main max-w-2xl py-8">
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container-main max-w-2xl py-8">
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">Post not found</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="container-main max-w-2xl py-8 space-y-6">
      <PostCard post={post} />

      <Card className="p-6">
        <h2 className="text-xl font-bold mb-6">Comments</h2>
        <CommentForm postId={postId} />
        <CommentList postId={postId} />
      </Card>
    </div>
  );
}
