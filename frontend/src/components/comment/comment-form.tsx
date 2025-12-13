"use client";

import { useState } from "react";
import {
  useCreateComment,
  useCommentCost,
  useAuth,
  useMyPage,
} from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { useToast } from "@/lib/stores";
import { Send, Coins } from "lucide-react";
import { ApiError } from "@/lib/api";

interface CommentFormProps {
  postId: string;
  parentCommentId?: string;
  onSuccess?: () => void;
}

export function CommentForm({
  postId,
  parentCommentId,
  onSuccess,
}: CommentFormProps) {
  const [content, setContent] = useState("");
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const { data: page } = useMyPage();
  const { data: costInfo } = useCommentCost();

  const { mutate: createComment, isPending } = useCreateComment();

  const handleSubmit = () => {
    if (!content.trim()) {
      toast({
        variant: "error",
        title: "Empty comment",
        description: "Please write something",
      });
      return;
    }

    if (content.length > 1000) {
      toast({
        variant: "error",
        title: "Too long",
        description: "Comment must be 1000 characters or less",
      });
      return;
    }

    createComment(
      { postId, data: { content, parent_comment_id: parentCommentId } },
      {
        onSuccess: () => {
          setContent("");
          toast({
            variant: "success",
            title: "Comment posted",
            description: "Your comment has been added",
          });
          onSuccess?.();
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

  if (!isAuthenticated) {
    return (
      <div className="p-4 bg-stone-100 rounded-lg text-center border-2 border-stone-300">
        <p className="text-sm text-stone-600 font-medium">
          Please log in to comment
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        {page?.avatar_url && (
          <img
            src={page.avatar_url}
            alt={page.username}
            className="w-10 h-10 rounded-full object-cover flex-shrink-0 border-2 border-stone-900"
          />
        )}
        <div className="flex-1">
          <textarea
            placeholder={
              parentCommentId ? "Write a reply..." : "Share your thoughts..."
            }
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, 1000))}
            className="w-full px-4 py-3 border-2 border-stone-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm bg-white text-stone-900 placeholder:text-stone-400"
            rows={parentCommentId ? 2 : 3}
            disabled={isPending}
          />
          <div className="mt-2 flex justify-between items-center">
            <div className="flex items-center gap-2 text-xs text-stone-500 font-medium">
              <span>{content.length}/1000</span>
              {costInfo && (
                <div className="flex items-center gap-1">
                  <Coins className="w-3 h-3" />
                  {costInfo.is_free ? (
                    <span className="text-green-600 font-bold">
                      Free ({costInfo.free_remaining} left today)
                    </span>
                  ) : (
                    <span className="text-amber-600 font-bold">
                      {costInfo.cost} tokens
                    </span>
                  )}
                </div>
              )}
            </div>
            <Button
              onClick={handleSubmit}
              disabled={isPending || !content.trim()}
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900"
            >
              <Send className="w-4 h-4 mr-2" />
              {isPending ? "Posting..." : "Post"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
