"use client"

import { PostComposer } from "@/components/post/post-composer"
import { Card } from "@/components/ui/card"

export default function ComposePage() {
  return (
    <div className="container-main max-w-2xl py-8">
      <Card className="p-8">
        <h1 className="text-3xl font-bold mb-6">Create a Post</h1>
        <PostComposer />
      </Card>
    </div>
  )
}
