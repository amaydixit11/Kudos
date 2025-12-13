import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sparkles, Coins, Users, TrendingUp, ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-teal-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-emerald-500/20 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10">
        {/* Nav */}
        <nav className="container mx-auto px-6 py-6 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-teal-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold bg-gradient-to-r from-teal-400 to-emerald-400 bg-clip-text text-transparent">
              Kudos
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/feed">
              <Button variant="ghost" className="text-slate-300 hover:text-white hover:bg-slate-800">
                Explore
              </Button>
            </Link>
            <Link href="/login">
              <Button className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white shadow-lg shadow-teal-500/25">
                Get Started
              </Button>
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <section className="container mx-auto px-6 py-24 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-teal-500/10 border border-teal-500/20 rounded-full text-sm text-teal-400 mb-8">
            <Sparkles className="w-4 h-4" />
            Token-Powered Social Network
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold text-white max-w-4xl mx-auto leading-tight">
            Where your{" "}
            <span className="bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              content
            </span>{" "}
            has real value
          </h1>
          
          <p className="text-xl text-slate-400 max-w-2xl mx-auto mt-8 leading-relaxed">
            Earn tokens when others appreciate your posts. Spend tokens to support creators you love. A new economy for social media.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-12">
            <Link href="/login">
              <Button size="lg" className="h-14 px-8 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white text-lg shadow-xl shadow-teal-500/25">
                Start Earning
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/feed">
              <Button size="lg" variant="outline" className="h-14 px-8 border-slate-700 text-white hover:bg-slate-800 text-lg">
                Explore Feed
              </Button>
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="container mx-auto px-6 py-24">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="p-8 bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl hover:border-teal-500/30 transition-all group">
              <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-emerald-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <Coins className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Earn Tokens</h3>
              <p className="text-slate-400 leading-relaxed">
                Get rewarded when others appreciate your content. 60% of every token spent goes directly to creators.
              </p>
            </div>

            <div className="p-8 bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl hover:border-teal-500/30 transition-all group">
              <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-cyan-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <Users className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Support Creators</h3>
              <p className="text-slate-400 leading-relaxed">
                Spend tokens on content you love. Your support directly helps creators and boosts their visibility.
              </p>
            </div>

            <div className="p-8 bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl hover:border-teal-500/30 transition-all group">
              <div className="w-14 h-14 bg-gradient-to-br from-cyan-500 to-blue-500 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <TrendingUp className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Fair Economy</h3>
              <p className="text-slate-400 leading-relaxed">
                Weekly stipends, progressive taxation, and token decay ensure the economy stays balanced and fair.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="container mx-auto px-6 py-24">
          <div className="relative p-12 bg-gradient-to-r from-teal-600 to-emerald-600 rounded-3xl text-center overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.15),transparent_50%)]" />
            <div className="relative z-10">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                Ready to join the future of social?
              </h2>
              <p className="text-teal-100 text-lg mb-8 max-w-xl mx-auto">
                Start with 100 free tokens and explore a new way to connect with creators.
              </p>
              <Link href="/login">
                <Button size="lg" className="h-14 px-10 bg-white text-teal-600 hover:bg-slate-100 text-lg font-semibold shadow-xl">
                  Get Started Free
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="container mx-auto px-6 py-12 border-t border-slate-800">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-lg flex items-center justify-center">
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
