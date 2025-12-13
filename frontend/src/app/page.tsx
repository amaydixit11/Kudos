import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sparkles, Coins, Users, TrendingUp, ArrowRight, Zap } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-stone-50">
      {/* Subtle pattern background */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.02]">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle, #292524 1px, transparent 1px)`,
            backgroundSize: '24px 24px'
          }}
        />
      </div>

      <div className="relative z-10">
        {/* Nav */}
        <nav className="container mx-auto px-6 py-6 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center border-2 border-stone-900 neo-shadow-sm">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-black text-stone-900">
              Kudos
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/feed">
              <Button variant="ghost" className="text-stone-600 hover:text-stone-900 hover:bg-stone-100 font-semibold">
                Explore
              </Button>
            </Link>
            <Link href="/login">
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900 neo-shadow-sm">
                Get Started
              </Button>
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <section className="container mx-auto px-6 py-20 md:py-28 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-100 border-2 border-stone-900 rounded-full text-sm text-indigo-700 font-bold mb-8">
            <Zap className="w-4 h-4" />
            The Social Network with Real Value
          </div>
          
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black text-stone-900 max-w-5xl mx-auto leading-[1.1] tracking-tight">
            Your content,{" "}
            <span className="text-indigo-600">
              your value
            </span>
          </h1>
          
          <p className="text-xl text-stone-600 max-w-2xl mx-auto mt-8 leading-relaxed">
            Earn tokens when others appreciate your posts. Spend tokens to support creators you love. 
            A fair economy for social media.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-12">
            <Link href="/login">
              <Button size="lg" className="h-14 px-8 bg-indigo-600 hover:bg-indigo-700 text-white text-lg font-bold border-2 border-stone-900 neo-shadow transition-all hover:-translate-y-0.5">
                Start Earning
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/feed">
              <Button size="lg" variant="outline" className="h-14 px-8 border-2 border-stone-900 bg-white text-stone-900 hover:bg-stone-100 text-lg font-bold neo-shadow-sm">
                Explore Feed
              </Button>
            </Link>
          </div>

          {/* Trust indicators */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-16 text-sm text-stone-500 font-medium">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full" />
              Live Economy
            </div>
            <div className="text-stone-300">•</div>
            <div>100 tokens on signup</div>
            <div className="text-stone-300">•</div>
            <div>Fair redistribution</div>
          </div>
        </section>

        {/* Features */}
        <section className="container mx-auto px-6 py-20">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-8 bg-white border-2 border-stone-900 rounded-2xl neo-shadow hover:-translate-y-1 transition-transform duration-200">
              <div className="w-14 h-14 bg-indigo-600 rounded-xl flex items-center justify-center mb-6 border-2 border-stone-900">
                <Coins className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-3">Earn Tokens</h3>
              <p className="text-stone-600 leading-relaxed">
                Get rewarded when others appreciate your content. 60% of every token spent goes directly to creators.
              </p>
            </div>

            <div className="p-8 bg-white border-2 border-stone-900 rounded-2xl neo-shadow hover:-translate-y-1 transition-transform duration-200">
              <div className="w-14 h-14 bg-violet-600 rounded-xl flex items-center justify-center mb-6 border-2 border-stone-900">
                <Users className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-3">Support Creators</h3>
              <p className="text-stone-600 leading-relaxed">
                Spend tokens on content you love. Your support directly helps creators and boosts their visibility.
              </p>
            </div>

            <div className="p-8 bg-white border-2 border-stone-900 rounded-2xl neo-shadow hover:-translate-y-1 transition-transform duration-200">
              <div className="w-14 h-14 bg-emerald-600 rounded-xl flex items-center justify-center mb-6 border-2 border-stone-900">
                <TrendingUp className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-stone-900 mb-3">Fair Economy</h3>
              <p className="text-stone-600 leading-relaxed">
                Weekly stipends, progressive taxation, and token decay ensure the economy stays balanced and fair.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="container mx-auto px-6 py-20">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-black text-stone-900 mb-4">How it works</h2>
            <p className="text-stone-600 max-w-lg mx-auto">Simple, transparent, and fair token economics.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="w-14 h-14 bg-indigo-100 border-2 border-stone-900 rounded-full flex items-center justify-center mx-auto mb-4 text-indigo-700 font-black text-xl">1</div>
              <h3 className="font-bold text-stone-900 mb-2">Create & Post</h3>
              <p className="text-sm text-stone-600">Share your thoughts, ideas, and content with the community</p>
            </div>
            <div className="text-center">
              <div className="w-14 h-14 bg-violet-100 border-2 border-stone-900 rounded-full flex items-center justify-center mx-auto mb-4 text-violet-700 font-black text-xl">2</div>
              <h3 className="font-bold text-stone-900 mb-2">Earn Tokens</h3>
              <p className="text-sm text-stone-600">When others appreciate your content, they spend tokens on it</p>
            </div>
            <div className="text-center">
              <div className="w-14 h-14 bg-emerald-100 border-2 border-stone-900 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-700 font-black text-xl">3</div>
              <h3 className="font-bold text-stone-900 mb-2">Support Others</h3>
              <p className="text-sm text-stone-600">Use your tokens to support creators you believe in</p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="container mx-auto px-6 py-20">
          <div className="p-12 md:p-16 bg-indigo-600 border-2 border-stone-900 rounded-3xl text-center neo-shadow">
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4">
              Ready to get started?
            </h2>
            <p className="text-indigo-100 text-lg mb-8 max-w-xl mx-auto">
              Join now and receive 100 free tokens to start your journey.
            </p>
            <Link href="/login">
              <Button size="lg" className="h-14 px-10 bg-white text-indigo-600 hover:bg-stone-100 text-lg font-bold border-2 border-stone-900 neo-shadow-sm">
                Create Your Account
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
          </div>
        </section>

        {/* Footer */}
        <footer className="container mx-auto px-6 py-12 border-t-2 border-stone-200">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center border-2 border-stone-900">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-stone-600">Kudos</span>
            </div>
            <p className="text-stone-500 text-sm">
              © 2024 Kudos. Token-powered social network.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
