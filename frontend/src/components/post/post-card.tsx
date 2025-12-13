"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useSpendTokens } from "@/lib/queries";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Heart, MessageCircle, Share2, Coins, Loader2, Sparkles, Users } from "lucide-react";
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
    <Card className="p-5 bg-white border-2 border-stone-900 rounded-xl hover:-translate-y-0.5 transition-all duration-150 neo-shadow">
      <div className="flex gap-4">
        {/* Avatar */}
        <Link href={`/profile/${post.author?.username}`} className="flex-shrink-0">
          {post.author?.avatar_url ? (
            <img
              src={post.author.avatar_url}
              alt={post.author.username}
              className="w-12 h-12 rounded-full object-cover border-2 border-stone-900 hover:border-indigo-600 transition-colors"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center border-2 border-stone-900">
              <span className="text-white font-bold">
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
              className="font-bold text-stone-900 hover:text-indigo-600 transition-colors"
            >
              {post.author?.display_name}
            </Link>
            <span className="text-stone-400 text-sm">
              @{post.author?.username}
            </span>
            <span className="text-stone-300">·</span>
            <span className="text-stone-400 text-sm">{timeAgo}</span>
          </div>

          {/* Content */}
          <Link href={`/post/${post.post_id}`}>
            <p className="mt-3 text-stone-700 break-words whitespace-pre-wrap leading-relaxed hover:text-stone-900 transition-colors font-medium">
              {post.content}
            </p>
          </Link>

          {/* Stats */}
          <div className="mt-4 flex items-center gap-6 text-sm">
             <div className="flex items-center gap-2 text-stone-900 font-bold bg-indigo-50 px-2 py-1 rounded-md border border-stone-200">
              <Coins className="w-4 h-4 text-indigo-600" />
              <span>{post.total_tokens_received.toFixed(0)} tokens</span>
              <span className="text-stone-400 font-normal">from</span>
              <div className="flex items-center gap-1">
                <Users className="w-3 h-3 text-stone-500" />
                <span>{post.unique_spenders_count} people</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-stone-500 hover:text-stone-900 transition-colors cursor-pointer">
              <MessageCircle className="w-4 h-4" />
              <span className="font-bold">{post.comments_count}</span>
              <span className="text-xs font-normal">comments</span>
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
                  ? "border-2 border-stone-300 text-stone-400 bg-stone-50 font-bold"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900 shadow-[2px_2px_0px_0px_rgba(41,37,36,1)] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(41,37,36,1)] transition-all"
              }
            >
              <Sparkles className={`w-4 h-4 mr-1.5 ${post.has_spent ? "" : "text-white"}`} />
              {post.has_spent ? "Supported" : "Support"}
            </Button>
            <Link href={`/post/${post.post_id}`}>
              <Button variant="outline" size="sm" className="border-2 border-stone-300 text-stone-600 hover:text-stone-900 hover:bg-white hover:border-stone-900 font-bold shadow-sm">
                <MessageCircle className="w-4 h-4 mr-1.5" />
                Reply
              </Button>
            </Link>
            <Button variant="ghost" size="sm" className="text-stone-400 hover:text-indigo-600 hover:bg-indigo-50 font-medium">
              <Share2 className="w-4 h-4" />
            </Button>
          </div>

          {/* Spend Dialog */}
          {showSpendDialog && (
            <div className="mt-4 p-5 bg-stone-50 rounded-xl border-2 border-stone-900 space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-stone-900">Support this post</h4>
                <span className="text-2xl font-black text-indigo-600">
                  {spendAmount[0]} <span className="text-sm font-medium text-stone-400">tokens</span>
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
                <div className="p-3 bg-white rounded-lg border-2 border-stone-300">
                  <p className="text-xs text-stone-500 mb-1 font-bold uppercase tracking-wider">Creator</p>
                  <p className="text-lg font-black text-green-600">{(spendAmount[0] * 0.6).toFixed(1)}</p>
                </div>
                <div className="p-3 bg-white rounded-lg border-2 border-stone-300">
                  <p className="text-xs text-stone-500 mb-1 font-bold uppercase tracking-wider">Pool</p>
                  <p className="text-lg font-black text-indigo-600">{(spendAmount[0] * 0.3).toFixed(1)}</p>
                </div>
                <div className="p-3 bg-white rounded-lg border-2 border-stone-300">
                  <p className="text-xs text-stone-500 mb-1 font-bold uppercase tracking-wider">Burned</p>
                  <p className="text-lg font-black text-amber-600">{(spendAmount[0] * 0.1).toFixed(1)}</p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setShowSpendDialog(false)}
                  variant="outline"
                  className="flex-1 border-2 border-stone-300 text-stone-600 hover:bg-stone-100 font-bold"
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSpend}
                  disabled={isPending}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900"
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
