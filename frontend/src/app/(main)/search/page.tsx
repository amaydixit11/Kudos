"use client";

import { useState, useEffect } from "react";
import { useSearchPages } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Search, Coins, Users, TrendingUp } from "lucide-react";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const { data, isLoading } = useSearchPages(debouncedQuery);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const users = data?.users || [];

  return (
    <div className="py-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Explore</h1>
        <p className="text-slate-400 mt-1">Find creators and connect</p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
        <Input
          type="text"
          placeholder="Search by username or name..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-12 h-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-teal-500 focus:ring-teal-500/20"
        />
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20 bg-slate-800/50" />
          ))}
        </div>
      ) : query.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-20 h-20 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Users className="w-10 h-10 text-slate-500" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">Discover Creators</h3>
          <p className="text-slate-400">
            Start typing to search for users
          </p>
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-20 h-20 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Search className="w-10 h-10 text-slate-500" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">No results</h3>
          <p className="text-slate-400">
            No users found matching "{query}"
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((user: any) => (
            <Link key={user.page_id} href={`/profile/${user.username}`}>
              <Card className="p-4 bg-slate-900/50 border-slate-800 hover:border-slate-700 hover:bg-slate-800/50 transition-all cursor-pointer group">
                <div className="flex gap-4 items-center">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.username}
                      className="w-14 h-14 rounded-xl object-cover ring-2 ring-slate-700 group-hover:ring-teal-500 transition-all"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center">
                      <span className="text-xl font-bold text-white">
                        {user.display_name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white group-hover:text-teal-400 transition-colors truncate">
                      {user.display_name}
                    </p>
                    <p className="text-sm text-slate-400 truncate">
                      @{user.username}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1.5 text-teal-400">
                      <Coins className="w-4 h-4" />
                      <span className="font-bold">{user.total_tokens_earned.toFixed(1)}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      earned
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
