"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Search, Flame, UserPlus, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";

export function RightSidebar() {
  return (
    <div className="hidden lg:block w-[350px] pl-8 py-6 h-screen sticky top-0 overflow-y-auto hide-scrollbar space-y-6">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
        <Input 
          placeholder="Search Kudos..." 
          className="bg-stone-100 border-none pl-10 h-10 rounded-full focus:ring-2 focus:ring-indigo-600/20"
        />
      </div>

      {/* Trending Topics */}
      <Card className="bg-stone-50 border-2 border-stone-900 overflow-hidden">
        <div className="p-4 border-b-2 border-stone-200">
          <h3 className="font-black text-lg text-stone-900 flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-600" />
            Trending Now
          </h3>
        </div>
        <div className="divide-y-2 divide-stone-200">
          {[
            { tag: "WebDesign", posts: "12.5k" },
            { tag: "CryptoArt", posts: "8.2k" },
            { tag: "IndieHackers", posts: "5.1k" },
            { tag: "NextJS", posts: "4.8k" },
          ].map((topic, i) => (
            <div key={i} className="p-4 hover:bg-white transition-colors cursor-pointer group">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-stone-500 font-bold mb-1">Trending in Tech</p>
                  <p className="font-bold text-stone-900 group-hover:text-indigo-600">#{topic.tag}</p>
                </div>
                <div className="text-stone-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs text-stone-500 mt-1 font-medium">{topic.posts} posts</p>
            </div>
          ))}
          <div className="p-3 text-center">
            <Button variant="ghost" size="sm" className="text-indigo-600 font-bold hover:bg-indigo-50 w-full">
              Show more
            </Button>
          </div>
        </div>
      </Card>

      {/* Who to follow */}
      <Card className="bg-white border-2 border-stone-900 overflow-hidden">
        <div className="p-4 border-b-2 border-stone-100">
          <h3 className="font-black text-lg text-stone-900">Who to follow</h3>
        </div>
        <div className="divide-y divide-stone-100">
          {[
            { name: "Sarah Design", handle: "@sarah_ux", avatar: null, initial: "S" },
            { name: "Tech Daily", handle: "@techdaily", avatar: null, initial: "T" },
            { name: "Alex Code", handle: "@alexcodes", avatar: null, initial: "A" },
          ].map((user, i) => (
            <div key={i} className="p-4 flex items-center justify-between hover:bg-stone-50 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center border-2 border-stone-900 text-indigo-700 font-black">
                  {user.initial}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-stone-900 truncate">{user.name}</p>
                  <p className="text-xs text-stone-500 truncate">{user.handle}</p>
                </div>
              </div>
              <Button size="sm" className="bg-stone-900 text-white font-bold hover:bg-stone-700 h-8 rounded-full px-4">
                Follow
              </Button>
            </div>
          ))}
          <div className="p-3 text-center">
            <Button variant="ghost" size="sm" className="text-indigo-600 font-bold hover:bg-indigo-50 w-full">
              Show more
            </Button>
          </div>
        </div>
      </Card>

      {/* Footer Links */}
      <div className="flex flex-wrap gap-x-4 gap-y-2 px-2 text-xs text-stone-500 font-medium">
        <Link href="#" className="hover:underline">Terms of Service</Link>
        <Link href="#" className="hover:underline">Privacy Policy</Link>
        <Link href="#" className="hover:underline">Cookie Policy</Link>
        <Link href="#" className="hover:underline">Accessibility</Link>
        <Link href="#" className="hover:underline">Ads info</Link>
        <p>© 2024 Kudos Inc.</p>
      </div>
    </div>
  );
}
