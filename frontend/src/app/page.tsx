import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sparkles, Coins, Users, TrendingUp, ArrowRight, Zap } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-violet-950/30 relative overflow-hidden">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[500px] h-[500px] bg-violet-600/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-indigo-600/5 rounded-full blur-3xl" />
        
        {/* Subtle grid overlay */}
        <div 
          className="absolute inset-0 opacity-[0.015]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                             linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
            backgroundSize: '60px 60px'
          }}
        />
      </div>

      <div className="relative z-10">
        {/* Nav */}
        <nav className="container mx-auto px-6 py-6 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-violet-500/25 group-hover:shadow-violet-500/40 transition-all duration-300">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold text-white">
              Kudos
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/feed">
              <Button variant="ghost" className="text-slate-400 hover:text-white hover:bg-slate-800/60">
                Explore
              </Button>
            </Link>
            <Link href="/login">
              <Button className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white shadow-lg shadow-violet-500/25">
                Get Started
              </Button>
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <section className="container mx-auto px-6 py-24 md:py-32 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-violet-500/10 border border-violet-500/20 rounded-full text-sm text-violet-400 mb-8">
            <Zap className="w-4 h-4" />
            The Social Network with Real Value
          </div>
          
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold text-white max-w-5xl mx-auto leading-[1.1] tracking-tight">
            Your content,{" "}
            <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
              your value
            </span>
          </h1>
          
          <p className="text-xl text-slate-400 max-w-2xl mx-auto mt-8 leading-relaxed">
            Earn tokens when others appreciate your posts. Spend tokens to support creators you love. 
            A fair economy for social media.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-12">
            <Link href="/login">
              <Button size="lg" className="h-14 px-8 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white text-lg shadow-xl shadow-violet-500/25 hover:shadow-violet-500/40 transition-all duration-300">
                Start Earning
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/feed">
              <Button size="lg" variant="outline" className="h-14 px-8 border-slate-700 bg-slate-900/50 text-white hover:bg-slate-800 text-lg">
                Explore Feed
              </Button>
            </Link>
          </div>

          {/* Trust indicators */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-16 text-sm text-slate-500">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              Live Economy
            </div>
            <div>•</div>
            <div>100 tokens on signup</div>
            <div>•</div>
            <div>Fair redistribution</div>
          </div>
        </section>

        {/* Features */}
        <section className="container mx-auto px-6 py-24">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-8 bg-slate-900/60 backdrop-blur-sm border border-slate-800/80 rounded-2xl hover:border-violet-500/30 transition-all duration-300 group">
              <div className="w-14 h-14 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-violet-500/20">
                <Coins className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Earn Tokens</h3>
              <p className="text-slate-400 leading-relaxed">
                Get rewarded when others appreciate your content. 60% of every token spent goes directly to creators.
              </p>
            </div>

            <div className="p-8 bg-slate-900/60 backdrop-blur-sm border border-slate-800/80 rounded-2xl hover:border-violet-500/30 transition-all duration-300 group">
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-fuchsia-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-purple-500/20">
                <Users className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Support Creators</h3>
              <p className="text-slate-400 leading-relaxed">
                Spend tokens on content you love. Your support directly helps creators and boosts their visibility.
              </p>
            </div>

            <div className="p-8 bg-slate-900/60 backdrop-blur-sm border border-slate-800/80 rounded-2xl hover:border-violet-500/30 transition-all duration-300 group">
              <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-500/20">
                <TrendingUp className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Fair Economy</h3>
              <p className="text-slate-400 leading-relaxed">
                Weekly stipends, progressive taxation, and token decay ensure the economy stays balanced and fair.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="container mx-auto px-6 py-24">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">How it works</h2>
            <p className="text-slate-400 max-w-lg mx-auto">Simple, transparent, and fair token economics.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="w-12 h-12 bg-violet-500/20 border border-violet-500/30 rounded-full flex items-center justify-center mx-auto mb-4 text-violet-400 font-bold">1</div>
              <h3 className="font-semibold text-white mb-2">Create & Post</h3>
              <p className="text-sm text-slate-400">Share your thoughts, ideas, and content with the community</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-purple-500/20 border border-purple-500/30 rounded-full flex items-center justify-center mx-auto mb-4 text-purple-400 font-bold">2</div>
              <h3 className="font-semibold text-white mb-2">Earn Tokens</h3>
              <p className="text-sm text-slate-400">When others appreciate your content, they spend tokens on it</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-fuchsia-500/20 border border-fuchsia-500/30 rounded-full flex items-center justify-center mx-auto mb-4 text-fuchsia-400 font-bold">3</div>
              <h3 className="font-semibold text-white mb-2">Support Others</h3>
              <p className="text-sm text-slate-400">Use your tokens to support creators you believe in</p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="container mx-auto px-6 py-24">
          <div className="relative p-12 md:p-16 bg-gradient-to-r from-violet-600/90 to-purple-600/90 rounded-3xl text-center overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.15),transparent_50%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(0,0,0,0.2),transparent_50%)]" />
            
            <div className="relative z-10">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                Ready to get started?
              </h2>
              <p className="text-violet-100 text-lg mb-8 max-w-xl mx-auto">
                Join now and receive 100 free tokens to start your journey.
              </p>
              <Link href="/login">
                <Button size="lg" className="h-14 px-10 bg-white text-violet-600 hover:bg-slate-100 text-lg font-semibold shadow-xl">
                  Create Your Account
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="container mx-auto px-6 py-12 border-t border-slate-800/50">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-violet-500 to-purple-600 rounded-lg flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-slate-400">Kudos</span>
            </div>
            <p className="text-slate-500 text-sm">
              © 2024 Kudos. Token-powered social network.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
