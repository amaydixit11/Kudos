"use client";

import { useCommentsByPost } from "@/lib/queries";
import { Skeleton } from "@/components/ui/skeleton";
import { CommentItem } from "./comment-item";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import { WATCH_ONLY } from "@/lib/utils/constants";

interface CommentListProps {
  postId: string;
}

export function CommentList({ postId }: CommentListProps) {
  const [expandedThreads, setExpandedThreads] = useState<Set<string>>(
    new Set()
  );
  const { data, isLoading, error } = useCommentsByPost(postId, { limit: 50 });

  if (isLoading) {
    return (
      <div className="space-y-4 mt-6">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-6 p-4 bg-destructive/10 rounded-lg text-center">
        <p className="text-sm text-destructive">Failed to load comments</p>
      </div>
    );
  }

  const comments = data?.comments || [];
  const topLevelComments = comments.filter((c: any) => !c.parent_comment_id);

  const repliesByParent = comments.reduce((acc: any, c: any) => {
    if (c.parent_comment_id) {
      if (!acc[c.parent_comment_id]) acc[c.parent_comment_id] = [];
      acc[c.parent_comment_id].push(c);
    }
    return acc;
  }, {} as Record<string, any[]>);

  const toggleThread = (commentId: string) => {
    const newExpanded = new Set(expandedThreads);
    if (newExpanded.has(commentId)) {
      newExpanded.delete(commentId);
    } else {
      newExpanded.add(commentId);
    }
    setExpandedThreads(newExpanded);
  };

  return (
    <div className="space-y-4 mt-6">
      {comments.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">
          {WATCH_ONLY ? "No comments yet." : "No comments yet. Be the first!"}
        </p>
      ) : (
        topLevelComments.map((comment: any) => (
          <div key={comment.comment_id}>
            <CommentItem comment={comment} postId={postId} />

            {repliesByParent[comment.comment_id] &&
              repliesByParent[comment.comment_id].length > 0 && (
                <div className="ml-8 mt-3">
                  {expandedThreads.has(comment.comment_id) ? (
                    <div className="space-y-3 border-l-2 border-border pl-4">
                      {repliesByParent[comment.comment_id].map((reply: any) => (
                        <CommentItem
                          key={reply.comment_id}
                          comment={reply}
                          postId={postId}
                          isReply
                        />
                      ))}
                      <Button
                        onClick={() => toggleThread(comment.comment_id)}
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                      >
                        <ChevronUp className="w-3 h-3 mr-1" />
                        Hide replies
                      </Button>
                    </div>
                  ) : (
                    <Button
                      onClick={() => toggleThread(comment.comment_id)}
                      variant="ghost"
                      size="sm"
                      className="text-xs text-primary"
                    >
                      <ChevronDown className="w-3 h-3 mr-1" />
                      Show {repliesByParent[comment.comment_id].length}{" "}
                      {repliesByParent[comment.comment_id].length === 1
                        ? "reply"
                        : "replies"}
                    </Button>
                  )}
                </div>
              )}
          </div>
        ))
      )}
    </div>
  );
}