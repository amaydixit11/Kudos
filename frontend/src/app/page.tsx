import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted">
      <div className="container-main flex flex-col items-center justify-center min-h-screen text-center space-y-8">
        <div className="space-y-4">
          <h1 className="text-5xl font-bold text-foreground">Welcome to Kudos</h1>
          <p className="text-xl text-muted max-w-2xl">
            A token-based social network where your content is valued and rewarded
          </p>
        </div>

        <div className="flex gap-4">
          <Link href="/login">
            <Button size="lg">Get Started</Button>
          </Link>
          <Link href="/feed">
            <Button size="lg" variant="outline">
              Browse Feed
            </Button>
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-8 mt-16 max-w-4xl">
          <div className="space-y-2">
            <h3 className="font-bold text-lg">Earn Tokens</h3>
            <p className="text-muted">Get rewarded when others appreciate your content</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-lg">Support Creators</h3>
            <p className="text-muted">Spend tokens to support content you love</p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-lg">Build Community</h3>
            <p className="text-muted">Connect with like-minded people and creators</p>
          </div>
        </div>
      </div>
    </div>
  )
}
