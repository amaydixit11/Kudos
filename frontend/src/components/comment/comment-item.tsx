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
      className={`p-4 ${isReply ? "bg-muted" : "bg-background border-border"}`}
    >
      <div className="flex gap-3">
        {comment.author?.avatar_url && (
          <img
            src={comment.author.avatar_url}
            alt={comment.author.username}
            className="w-10 h-10 rounded-full object-cover flex-shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/profile/${comment.author?.username}`}
              className="font-semibold hover:text-primary text-sm"
            >
              {comment.author?.display_name}
            </Link>
            <span className="text-muted-foreground text-xs">
              @{comment.author?.username}
            </span>
            <span className="text-muted-foreground text-xs">{timeAgo}</span>
          </div>
          <p className="mt-2 text-sm break-words">{comment.content}</p>

          <div className="mt-3 flex items-center gap-4 text-xs">
            {comment.total_tokens_received > 0 && (
              <span className="text-primary font-semibold flex items-center gap-1">
                <Coins className="w-3 h-3" />
                {comment.total_tokens_received.toFixed(1)}
              </span>
            )}
            {comment.was_free && (
              <span className="text-muted-foreground">Free comment</span>
            )}
          </div>

          <div className="mt-3 flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => setShowSpendDialog(!showSpendDialog)}
              disabled={comment.has_spent}
            >
              <Heart
                className={`w-3 h-3 mr-1 ${
                  comment.has_spent ? "fill-current" : ""
                }`}
              />
              {comment.has_spent ? "Spent" : "Support"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => setShowReplyForm(!showReplyForm)}
            >
              <Reply className="w-3 h-3 mr-1" />
              Reply
            </Button>
          </div>

          {showSpendDialog && (
            <div className="mt-3 p-3 bg-background rounded-lg border border-border space-y-2">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-medium">Amount</label>
                  <span className="text-sm font-bold text-primary">
                    {spendAmount}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={spendAmount}
                  onChange={(e) => setSpendAmount(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowSpendDialog(false)}
                  variant="outline"
                  size="sm"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSpend}
                  disabled={isPending}
                  size="sm"
                  className="flex-1"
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
