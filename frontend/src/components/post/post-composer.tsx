"use client";

import { useState } from "react";
import { useCreatePost, useMyPage } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/lib/stores";
import { Send, Image, Loader2 } from "lucide-react";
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
            title: "Post created!",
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
    <Card className="p-5 bg-white border-2 border-stone-900 rounded-xl">
      <div className="flex gap-4">
        {/* Avatar */}
        {page?.avatar_url ? (
          <img
            src={page.avatar_url}
            alt={page.username}
            className="w-12 h-12 rounded-full object-cover border-2 border-stone-900 flex-shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0 border-2 border-stone-900">
            <span className="text-white font-bold">
              {page?.display_name?.charAt(0).toUpperCase() || "?"}
            </span>
          </div>
        )}

        <div className="flex-1">
          <textarea
            placeholder="What's happening?"
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, 2000))}
            onFocus={() => setIsExpanded(true)}
            className="w-full px-0 py-2 bg-transparent border-0 text-stone-900 placeholder:text-stone-400 resize-none focus:outline-none focus:ring-0 text-lg"
            rows={isExpanded ? 4 : 2}
          />

          {isExpanded && (
            <>
              <div className="border-t-2 border-stone-200 pt-4 mt-2">
                <div className="flex justify-between items-center">
                  {/* Actions */}
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50" disabled>
                      <Image className="w-5 h-5" />
                    </Button>
                  </div>

                  {/* Character count & Post button */}
                  <div className="flex items-center gap-4">
                    <span className={`text-sm font-medium ${content.length > 1800 ? 'text-amber-600' : 'text-stone-400'}`}>
                      {content.length}/2000
                    </span>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          setContent("");
                          setIsExpanded(false);
                        }}
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        className="text-stone-500 hover:text-stone-900 font-medium"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleSubmit}
                        disabled={isPending || !content.trim()}
                        size="sm"
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900 px-6"
                      >
                        {isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Send className="w-4 h-4 mr-2" />
                            Post
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
