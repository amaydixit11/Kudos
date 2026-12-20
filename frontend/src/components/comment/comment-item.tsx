"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import { Heart, Reply, Trash2, Coins } from "lucide-react";
import { useSpendTokens, useAuth } from "@/lib/queries";
import { useToast } from "@/lib/stores";
import { CommentForm } from "./comment-form";
import { ApiError } from "@/lib/api";
import { WATCH_ONLY } from "@/lib/utils/constants";

interface CommentItemProps {
  comment: any;
  postId: string;
  isReply?: boolean;
}

export function CommentItem({
  comment,
  postId,
  isReply = false,
}: CommentItemProps) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [showSpendDialog, setShowSpendDialog] = useState(false);
  const [spendAmount, setSpendAmount] = useState(1);
  const { user } = useAuth();
  const { toast } = useToast();
  const { mutate: spendTokens, isPending } = useSpendTokens();

  const createdAt = new Date(comment.created_at);
  const timeAgo = formatDistanceToNow(createdAt, { addSuffix: true });
  const isOwner = user?.account_id === comment.author?.page_id;

  const handleSpend = () => {
    spendTokens(
      {
        target_type: "comment",
        target_id: comment.comment_id,
        amount: spendAmount,
      },
      {
        onSuccess: () => {
          setShowSpendDialog(false);
          setSpendAmount(1);
          toast({
            variant: "success",
            title: "Tokens spent",
            description: `You supported this comment with ${spendAmount} tokens`,
          });
        },
        onError: (error) => {
          if (error instanceof ApiError) {
            toast({
              variant: "error",
              title: "Error",
              description: error.message,
            });
          }
        },
      }
    );
  };

  return (
    <Card
      className={`p-4 ${isReply ? "bg-stone-50 border-2 border-stone-200" : "bg-white border-2 border-stone-300"} rounded-xl`}
    >
      <div className="flex gap-3">
        {comment.author?.avatar_url ? (
          <img
            src={comment.author.avatar_url}
            alt={comment.author.username}
            className="w-10 h-10 rounded-full object-cover flex-shrink-0 border-2 border-stone-900"
          />
        ) : (
          <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0 border-2 border-stone-900">
            <span className="text-white font-bold text-sm">
              {comment.author?.display_name?.charAt(0).toUpperCase()}
            </span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/profile/${comment.author?.username}`}
              className="font-bold hover:text-indigo-600 text-sm text-stone-900"
            >
              {comment.author?.display_name}
            </Link>
            <span className="text-stone-400 text-xs font-medium">
              @{comment.author?.username}
            </span>
            <span className="text-stone-400 text-xs">{timeAgo}</span>
          </div>
          <p className="mt-2 text-sm break-words text-stone-700">{comment.content}</p>

          <div className="mt-3 flex items-center gap-4 text-xs">
            {comment.total_tokens_received > 0 && (
              <span className="text-indigo-600 font-bold flex items-center gap-1">
                <Coins className="w-3 h-3" />
                {comment.total_tokens_received.toFixed(1)}
              </span>
            )}
            {comment.was_free && (
              <span className="text-stone-400 font-medium">Free comment</span>
            )}
          </div>

          {!WATCH_ONLY && <div className="mt-3 flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-stone-600 hover:text-indigo-600 hover:bg-indigo-50 font-medium"
              onClick={() => setShowSpendDialog(!showSpendDialog)}
              disabled={comment.has_spent}
            >
              <Heart
                className={`w-3 h-3 mr-1 ${
                  comment.has_spent ? "fill-current text-indigo-600" : ""
                }`}
              />
              {comment.has_spent ? "Spent" : "Support"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-stone-600 hover:text-indigo-600 hover:bg-indigo-50 font-medium"
              onClick={() => setShowReplyForm(!showReplyForm)}
            >
              <Reply className="w-3 h-3 mr-1" />
              Reply
            </Button>
          </div>}

          {showSpendDialog && (
            <div className="mt-3 p-3 bg-stone-50 rounded-lg border-2 border-stone-300 space-y-2">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold text-stone-700">Amount</label>
                  <span className="text-sm font-black text-indigo-600">
                    {spendAmount}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={spendAmount}
                  onChange={(e) => setSpendAmount(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowSpendDialog(false)}
                  variant="outline"
                  size="sm"
                  className="flex-1 border-2 border-stone-300 font-medium"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSpend}
                  disabled={isPending}
                  size="sm"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900"
                >
                  {isPending ? "Spending..." : `Spend ${spendAmount}`}
                </Button>
              </div>
            </div>
          )}

          {showReplyForm && (
            <div className="mt-3">
              <CommentForm
                postId={postId}
                parentCommentId={comment.comment_id}
                onSuccess={() => setShowReplyForm(false)}
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
