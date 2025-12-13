"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useSpendTokens } from "@/lib/queries";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Heart, MessageCircle, Share2, Coins, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/lib/stores";
import { ApiError } from "@/lib/api";
import { Post } from "@/lib/api/endpoints/posts.api";
import { Slider } from "@/components/ui/slider";

interface PostCardProps {
  post: Post;
}

export function PostCard({ post }: PostCardProps) {
  const [showSpendDialog, setShowSpendDialog] = useState(false);
  const [spendAmount, setSpendAmount] = useState([5]);
  const { mutate: spendTokens, isPending } = useSpendTokens();
  const { toast } = useToast();

  const handleSpend = () => {
    spendTokens(
      {
        target_type: "post",
        target_id: post.post_id,
        amount: spendAmount[0],
      },
      {
        onSuccess: () => {
          setShowSpendDialog(false);
          setSpendAmount([5]);
          toast({
            variant: "success",
            title: "Tokens spent!",
            description: `You supported this post with ${spendAmount[0]} tokens`,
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
    <Card className="p-5 bg-slate-900/60 border-slate-800/80 hover:border-slate-700/80 transition-all duration-300 hover:shadow-lg hover:shadow-violet-500/5">
      <div className="flex gap-4">
        {/* Avatar */}
        <Link href={`/profile/${post.author?.username}`} className="flex-shrink-0">
          {post.author?.avatar_url ? (
            <img
              src={post.author.avatar_url}
              alt={post.author.username}
              className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-700/50 hover:ring-violet-500/50 transition-all"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <span className="text-white font-semibold">
                {post.author?.display_name?.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </Link>

        <div className="flex-1 min-w-0">
          {/* Author Info */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/profile/${post.author?.username}`}
              className="font-semibold text-white hover:text-violet-400 transition-colors"
            >
              {post.author?.display_name}
            </Link>
            <span className="text-slate-500 text-sm">
              @{post.author?.username}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-500 text-sm">{timeAgo}</span>
          </div>

          {/* Content */}
          <Link href={`/post/${post.post_id}`}>
            <p className="mt-3 text-slate-200 break-words whitespace-pre-wrap leading-relaxed hover:text-white transition-colors">
              {post.content}
            </p>
          </Link>

          {/* Stats */}
          <div className="mt-4 flex items-center gap-6 text-sm">
            <div className="flex items-center gap-1.5 text-slate-500">
              <MessageCircle className="w-4 h-4" />
              <span>{post.comments_count}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-500">
              <Heart className="w-4 h-4" />
              <span>{post.unique_spenders_count}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-violet-400" />
              <span className="font-semibold text-violet-400">
                {post.total_tokens_received.toFixed(1)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-4 flex gap-2 flex-wrap">
            <Button
              onClick={() => setShowSpendDialog(!showSpendDialog)}
              variant={post.has_spent ? "outline" : "default"}
              size="sm"
              disabled={post.has_spent}
              className={
                post.has_spent
                  ? "border-slate-700 text-slate-400"
                  : "bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-md shadow-violet-500/20"
              }
            >
              <Sparkles className={`w-4 h-4 mr-1.5 ${post.has_spent ? "" : "text-white"}`} />
              {post.has_spent ? "Supported" : "Support"}
            </Button>
            <Link href={`/post/${post.post_id}`}>
              <Button variant="outline" size="sm" className="border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800">
                <MessageCircle className="w-4 h-4 mr-1.5" />
                Reply
              </Button>
            </Link>
            <Button variant="ghost" size="sm" className="text-slate-500 hover:text-white hover:bg-slate-800">
              <Share2 className="w-4 h-4" />
            </Button>
          </div>

          {/* Spend Dialog */}
          {showSpendDialog && (
            <div className="mt-4 p-5 bg-slate-800/80 backdrop-blur rounded-xl border border-slate-700/50 space-y-4 animate-fade-in">
              <div className="flex justify-between items-center">
                <h4 className="font-semibold text-white">Support this post</h4>
                <span className="text-2xl font-bold text-violet-400">
                  {spendAmount[0]} <span className="text-sm font-normal text-slate-400">tokens</span>
                </span>
              </div>

              <Slider
                value={spendAmount}
                onValueChange={setSpendAmount}
                min={1}
                max={50}
                step={1}
                className="w-full"
              />

              {/* Distribution Preview */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-700/30">
                  <p className="text-xs text-slate-400 mb-1">Creator</p>
                  <p className="text-lg font-bold text-green-400">{(spendAmount[0] * 0.6).toFixed(1)}</p>
                </div>
                <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-700/30">
                  <p className="text-xs text-slate-400 mb-1">Pool</p>
                  <p className="text-lg font-bold text-violet-400">{(spendAmount[0] * 0.3).toFixed(1)}</p>
                </div>
                <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-700/30">
                  <p className="text-xs text-slate-400 mb-1">Burned</p>
                  <p className="text-lg font-bold text-orange-400">{(spendAmount[0] * 0.1).toFixed(1)}</p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setShowSpendDialog(false)}
                  variant="outline"
                  className="flex-1 border-slate-700 text-slate-300 hover:bg-slate-700"
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSpend}
                  disabled={isPending}
                  className="flex-1 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-lg shadow-violet-500/25"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    `Send ${spendAmount[0]} Tokens`
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
