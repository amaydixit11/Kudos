"use client"

import { PostComposer } from "@/components/post/post-composer"

export default function ComposePage() {
  return (
    <div className="py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Create Post</h1>
        <p className="text-slate-400 mt-1">Share your thoughts with the community</p>
      </div>
      <PostComposer />
    </div>
  )
}
