"use client";

import { useState } from "react";
import { useCreatePost, useMyPage } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { Send } from "lucide-react";
import { ApiError } from "@/lib/api";

export function PostComposer() {
  const [content, setContent] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const { toast } = useToast();
  const { data: page } = useMyPage();
  const { mutate: createPost, isPending } = useCreatePost();

  const handleSubmit = () => {
    if (!content.trim()) {
      toast({
        variant: "error",
        title: "Empty post",
        description: "Please write something",
      });
      return;
    }

    if (content.length > 2000) {
      toast({
        variant: "error",
        title: "Too long",
        description: "Post must be 2000 characters or less",
      });
      return;
    }

    createPost(
      { content },
      {
        onSuccess: () => {
          setContent("");
          setIsExpanded(false);
          toast({
            variant: "success",
            title: "Post created",
            description: "Your post has been shared",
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
              description: "Failed to create post",
            });
          }
        },
      }
    );
  };

  return (
    <Card className="p-6">
      <div className="flex gap-4">
        {page?.avatar_url && (
          <img
            src={page.avatar_url}
            alt={page.username}
            className="w-12 h-12 rounded-full object-cover flex-shrink-0"
          />
        )}
        <div className="flex-1">
          <textarea
            placeholder="What's on your mind?"
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, 2000))}
            onFocus={() => setIsExpanded(true)}
            className="w-full px-4 py-3 border border-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary text-base"
            rows={isExpanded ? 4 : 1}
          />

          {isExpanded && (
            <div className="mt-4 flex justify-between items-center">
              <span className="text-xs text-muted-foreground">
                {content.length}/2000
              </span>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setContent("");
                    setIsExpanded(false);
                  }}
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={isPending || !content.trim()}
                  size="sm"
                >
                  <Send className="w-4 h-4 mr-2" />
                  {isPending ? "Posting..." : "Post"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
