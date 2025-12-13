"use client"

import { PostComposer } from "@/components/post/post-composer"
import { Card } from "@/components/ui/card"
import { PenTool } from "lucide-react"

export default function ComposePage() {
  return (
    <div className="py-6 max-w-2xl mx-auto">
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center border-2 border-stone-900">
          <PenTool className="w-5 h-5 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-stone-900">Create Post</h1>
          <p className="text-stone-500 font-medium text-sm">Share your thoughts with the community</p>
        </div>
      </div>
      
      <PostComposer />

      <Card className="mt-6 p-4 bg-amber-50 border-2 border-stone-900">
        <h3 className="font-bold text-stone-900 mb-2">Posting Tips</h3>
        <ul className="list-disc list-inside text-sm text-stone-700 space-y-1 font-medium">
          <li>Keep it authentic and meaningful</li>
          <li>Others will spend tokens to support your content</li>
          <li>You earn <span className="text-green-600 font-bold">60%</span> of tokens spent on your post</li>
          <li>First post of the day is free!</li>
        </ul>
      </Card>
    </div>
  )
}
