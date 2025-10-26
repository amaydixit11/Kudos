"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useSpendTokens } from "@/lib/queries";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Heart, MessageCircle, Share2, Coins } from "lucide-react";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";
import { Post } from "@/lib/api/endpoints/posts.api";

interface PostCardProps {
  post: Post;
}

export function PostCard({ post }: PostCardProps) {
  const [showSpendDialog, setShowSpendDialog] = useState(false);
  const [spendAmount, setSpendAmount] = useState(1);
  const { mutate: spendTokens, isPending } = useSpendTokens();
  const { toast } = useToast();

  const handleSpend = () => {
    spendTokens(
      {
        target_type: "post",
        target_id: post.post_id,
        amount: spendAmount,
      },
      {
        onSuccess: () => {
          setShowSpendDialog(false);
          setSpendAmount(1);
          toast({
            variant: "success",
            title: "Tokens spent",
            description: `You supported this post with ${spendAmount} tokens`,
          });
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
              description: "Failed to spend tokens",
            });
          }
        },
      }
    );
  };

  const createdAt = new Date(post.created_at);
  const timeAgo = formatDistanceToNow(createdAt, { addSuffix: true });

  return (
    <Card className="p-6 hover:shadow-md transition-shadow">
      <div className="flex gap-4">
        {post.author?.avatar_url && (
          <Link href={`/profile/${post.author.username}`}>
            <img
              src={post.author.avatar_url}
              alt={post.author.username}
              className="w-12 h-12 rounded-full object-cover flex-shrink-0 hover:ring-2 ring-primary transition-all"
            />
          </Link>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/profile/${post.author?.username}`}
              className="font-semibold hover:text-primary transition-colors"
            >
              {post.author?.display_name}
            </Link>
            <span className="text-muted-foreground text-sm">
              @{post.author?.username}
            </span>
            <span className="text-muted-foreground text-sm">{timeAgo}</span>
          </div>

          <Link href={`/post/${post.post_id}`}>
            <p className="mt-3 text-foreground break-words whitespace-pre-wrap hover:text-foreground/80 transition-colors">
              {post.content}
            </p>
          </Link>

          <div className="mt-4 flex items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <MessageCircle className="w-4 h-4" />
              <span>{post.comments_count}</span>
            </div>
            <div className="flex items-center gap-1">
              <Heart className="w-4 h-4" />
              <span>{post.unique_spenders_count} people</span>
            </div>
            <div className="flex items-center gap-1">
              <Coins className="w-4 h-4" />
              <span className="font-semibold text-primary">
                {post.total_tokens_received.toFixed(1)} tokens
              </span>
            </div>
          </div>

          <div className="mt-4 flex gap-2 flex-wrap">
            <Button
              onClick={() => setShowSpendDialog(!showSpendDialog)}
              variant={post.has_spent ? "outline" : "default"}
              size="sm"
              disabled={post.has_spent}
            >
              <Heart
                className={`w-4 h-4 mr-1 ${
                  post.has_spent ? "fill-current" : ""
                }`}
              />
              {post.has_spent ? "Already Spent" : "Spend Tokens"}
            </Button>
            <Link href={`/post/${post.post_id}`}>
              <Button variant="outline" size="sm">
                <MessageCircle className="w-4 h-4 mr-1" />
                Reply
              </Button>
            </Link>
            <Button variant="outline" size="sm">
              <Share2 className="w-4 h-4" />
            </Button>
          </div>

          {showSpendDialog && (
            <div className="mt-4 p-4 bg-muted rounded-lg space-y-3 border border-border">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium">Amount</label>
                  <span className="text-lg font-bold text-primary">
                    {spendAmount}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={spendAmount}
                  onChange={(e) => setSpendAmount(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>
              <div className="text-xs text-muted-foreground space-y-1 bg-background p-3 rounded">
                <p className="flex justify-between">
                  <span>Creator (60%):</span>
                  <span className="font-semibold">
                    {(spendAmount * 0.6).toFixed(1)}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span>Government (20%):</span>
                  <span className="font-semibold">
                    {(spendAmount * 0.2).toFixed(1)}
                  </span>
                </p>
                <p className="flex justify-between">
                  <span>Burned (20%):</span>
                  <span className="font-semibold">
                    {(spendAmount * 0.2).toFixed(1)}
                  </span>
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowSpendDialog(false)}
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSpend}
                  disabled={isPending}
                  className="flex-1"
                  size="sm"
                >
                  {isPending ? "Spending..." : `Spend ${spendAmount} Tokens`}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
