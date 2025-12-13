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
    <Card className="p-5 bg-slate-900/50 border-slate-800">
      <div className="flex gap-4">
        {/* Avatar */}
        {page?.avatar_url ? (
          <img
            src={page.avatar_url}
            alt={page.username}
            className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-700 flex-shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center flex-shrink-0">
            <span className="text-white font-semibold">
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
            className="w-full px-0 py-2 bg-transparent border-0 text-white placeholder:text-slate-500 resize-none focus:outline-none focus:ring-0 text-lg"
            rows={isExpanded ? 4 : 2}
          />

          {isExpanded && (
            <>
              <div className="border-t border-slate-800 pt-4 mt-2">
                <div className="flex justify-between items-center">
                  {/* Actions */}
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" className="text-teal-400 hover:text-teal-300 hover:bg-teal-500/10" disabled>
                      <Image className="w-5 h-5" />
                    </Button>
                  </div>

                  {/* Character count & Post button */}
                  <div className="flex items-center gap-4">
                    <span className={`text-sm ${content.length > 1800 ? 'text-orange-400' : 'text-slate-500'}`}>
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
                        className="text-slate-400 hover:text-white"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleSubmit}
                        disabled={isPending || !content.trim()}
                        size="sm"
                        className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white shadow-md shadow-teal-500/20 px-6"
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
