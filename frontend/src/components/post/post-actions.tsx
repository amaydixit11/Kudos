"use client"

import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { postsAPI } from "@/lib/api/posts"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { Edit2, Trash2 } from "lucide-react"

interface PostActionsProps {
  postId: string
  isOwner: boolean
  content: string
}

export function PostActions({ postId, isOwner, content }: PostActionsProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editedContent, setEditedContent] = useState(content)
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const { mutate: updatePost, isPending: isUpdating } = useMutation({
    mutationFn: (newContent: string) => postsAPI.updatePost(postId, newContent),
    onSuccess: () => {
      setIsEditing(false)
      queryClient.invalidateQueries({ queryKey: ["post", postId] })
      toast({ title: "Post updated", description: "Your changes have been saved" })
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to update post",
        variant: "destructive",
      })
    },
  })

  const { mutate: deletePost, isPending: isDeleting } = useMutation({
    mutationFn: () => postsAPI.deletePost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] })
      toast({ title: "Post deleted", description: "Your post has been removed" })
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to delete post",
        variant: "destructive",
      })
    },
  })

  if (!isOwner) return null

  if (isEditing) {
    return (
      <div className="space-y-3 mt-4 p-4 bg-muted rounded-lg border border-border">
        <textarea
          value={editedContent}
          onChange={(e) => setEditedContent(e.target.value.slice(0, 2000))}
          className="w-full px-4 py-3 border border-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary"
          rows={4}
        />
        <div className="flex justify-between items-center">
          <span className="text-xs text-muted">{editedContent.length}/2000</span>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setIsEditing(false)
                setEditedContent(content)
              }}
              variant="outline"
              size="sm"
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              onClick={() => updatePost(editedContent)}
              disabled={isUpdating || editedContent === content}
              size="sm"
            >
              {isUpdating ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-2 mt-4">
      <Button onClick={() => setIsEditing(true)} variant="outline" size="sm">
        <Edit2 className="w-4 h-4 mr-1" />
        Edit
      </Button>
      <Button
        onClick={() => {
          if (confirm("Are you sure you want to delete this post?")) {
            deletePost()
          }
        }}
        variant="outline"
        size="sm"
        disabled={isDeleting}
      >
        <Trash2 className="w-4 h-4 mr-1" />
        Delete
      </Button>
    </div>
  )
}
