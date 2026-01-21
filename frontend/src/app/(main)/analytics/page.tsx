"use client";

import { useAnalytics } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Coins, TrendingUp, Calendar, BarChart2, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";

export default function AnalyticsPage() {
  const { data, isLoading, isError } = useAnalytics();

  if (isLoading) {
    return (
      <div className="py-6 space-y-6">
        <Skeleton className="h-32 bg-stone-200 border-2 border-stone-300 rounded-xl" />
        <Skeleton className="h-64 bg-stone-200 border-2 border-stone-300 rounded-xl" />
        <Skeleton className="h-64 bg-stone-200 border-2 border-stone-300 rounded-xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="py-12 text-center text-red-600 font-bold bg-red-50 border-2 border-stone-900 rounded-xl">
        Failed to load analytics.
      </div>
    );
  }

  const { daily_earnings, top_posts, totals } = data;

  // Find max value for bar chart scaling
  const maxEarnings = Math.max(...daily_earnings.map(d => d.amount), 1);

  return (
    <div className="py-6 space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-stone-900 mb-2 flex items-center gap-2">
          <BarChart2 className="w-8 h-8 text-indigo-600" />
          Analytics
        </h1>
        <p className="text-stone-600 font-medium">Track your content performance</p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="p-4 border-2 border-stone-900 bg-white">
          <div className="flex items-center gap-2 text-stone-500 mb-2">
            <Coins className="w-4 h-4" />
            <span className="font-bold text-xs uppercase tracking-wider">Lifetime</span>
          </div>
          <p className="text-2xl font-black text-indigo-600">
            {totals.lifetime.toFixed(1)}
          </p>
        </Card>
        <Card className="p-4 border-2 border-stone-900 bg-white">
          <div className="flex items-center gap-2 text-stone-500 mb-2">
            <TrendingUp className="w-4 h-4" />
            <span className="font-bold text-xs uppercase tracking-wider">Last 30 Days</span>
          </div>
          <p className="text-2xl font-black text-green-600">
            {totals.last_30d.toFixed(1)}
          </p>
        </Card>
      </div>

      {/* Earnings Chart */}
      <Card className="p-6 border-2 border-stone-900 bg-stone-50">
        <h3 className="font-bold text-stone-900 mb-6 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-stone-500" />
          Last 7 Days Earnings
        </h3>
        
        <div className="h-48 flex items-end justify-between gap-2 px-2">
          {daily_earnings.map((day, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-2 group relative">
              <div 
                className="w-full bg-indigo-500 rounded-t-lg border-2 border-stone-900 border-b-0 hover:bg-indigo-600 transition-all relative group-hover:-translate-y-1"
                style={{ height: `${Math.max((day.amount / maxEarnings) * 100, 4)}%` }} // Min height 4%
              >
                 {/* Tooltip */}
                 <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-stone-900 text-white text-xs font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                    {day.amount.toFixed(1)}
                 </div>
              </div>
              <span className="text-xs font-bold text-stone-500">
                {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Top Posts */}
      <Card className="overflow-hidden border-2 border-stone-900 bg-white">
        <div className="p-4 border-b-2 border-stone-100 bg-stone-50">
          <h3 className="font-bold text-stone-900 flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            Top Earning Posts (30d)
          </h3>
        </div>
        
        <div className="divide-y divide-stone-100">
          {top_posts.length === 0 ? (
            <div className="p-8 text-center text-stone-500 font-medium">
              No earnings in the last 30 days.
            </div>
          ) : (
            top_posts.map((post, i) => (
              <Link 
                key={post.post_id} 
                href={`/post/${post.post_id}`}
                className="block p-4 hover:bg-stone-50 transition-colors"
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    <p className="text-stone-900 font-medium line-clamp-2 mb-1">{post.content}</p>
                    <p className="text-xs text-stone-400 font-bold">
                      {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-indigo-600">
                      {Number(post.total_tokens_received).toFixed(1)}
                    </p>
                    <p className="text-[10px] font-bold text-stone-400 uppercase">Tokens</p>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
