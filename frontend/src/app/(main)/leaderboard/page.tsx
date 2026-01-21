"use client";

import { useTopCreators, useTopSpenders } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Medal, Wallet, Users, Crown, Rocket } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function LeaderboardPage() {
  const { data: creatorsData, isLoading: isLoadingCreators } = useTopCreators();
  const { data: spendersData, isLoading: isLoadingSpenders } = useTopSpenders();

  const creators = creatorsData?.creators || [];
  const spenders = spendersData?.spenders || [];

  return (
    <div className="py-6">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-black text-stone-900 mb-2 flex items-center justify-center gap-3">
          <Crown className="w-8 h-8 text-amber-500 fill-amber-500" />
          Leaderboards
        </h1>
        <p className="text-stone-600 font-medium">Top contributors in the Kudos economy</p>
      </div>

      <Tabs defaultValue="creators" className="w-full">
        <TabsList className="grid w-full grid-cols-2 bg-stone-100 border-2 border-stone-900 p-1 rounded-xl mb-6">
          <TabsTrigger 
            value="creators"
            className="rounded-lg data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:border-2 data-[state=active]:border-stone-900 transition-all font-medium py-3"
          >
            <Rocket className="w-5 h-5 mr-2" />
            Top Creators
          </TabsTrigger>
          <TabsTrigger 
            value="spenders"
            className="rounded-lg data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:border-2 data-[state=active]:border-stone-900 transition-all font-medium py-3"
          >
            <Wallet className="w-5 h-5 mr-2" />
            Top Spenders
          </TabsTrigger>
        </TabsList>

        <TabsContent value="creators">
          <div className="space-y-4">
            {isLoadingCreators ? (
              [...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-20 bg-stone-200 border-2 border-stone-300 rounded-xl" />
              ))
            ) : creators.length === 0 ? (
              <EmptyState />
            ) : (
              creators.map((creator, index) => (
                <CreatorCard key={creator.page_id} creator={creator} rank={index + 1} />
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="spenders">
          <div className="space-y-4">
            {isLoadingSpenders ? (
              [...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-20 bg-stone-200 border-2 border-stone-300 rounded-xl" />
              ))
            ) : spenders.length === 0 ? (
              <EmptyState />
            ) : (
              spenders.map((spender, index) => (
                <SpenderCard key={spender.page_id} spender={spender} rank={index + 1} />
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CreatorCard({ creator, rank }: { creator: any; rank: number }) {
  const getRankStyle = (r: number) => {
    switch (r) {
      case 1: return "bg-amber-100 text-amber-700 border-amber-500";
      case 2: return "bg-stone-200 text-stone-700 border-stone-400";
      case 3: return "bg-orange-100 text-orange-700 border-orange-400";
      default: return "bg-white text-stone-500 border-stone-200";
    }
  };

  return (
    <Card className="p-4 border-2 border-stone-900 flex items-center gap-4 transition-transform hover:-translate-y-0.5">
      <div className={cn(
        "w-10 h-10 rounded-lg flex items-center justify-center font-black text-lg border-2",
        getRankStyle(rank)
      )}>
        #{rank}
      </div>
      
      <Link href={`/profile/${creator.username}`} className="flex items-center gap-3 flex-1 min-w-0 group">
        {creator.avatar_url ? (
          <img
            src={creator.avatar_url}
            alt={creator.username}
            className="w-12 h-12 rounded-full border-2 border-stone-900 object-cover group-hover:border-indigo-600 transition-colors"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-indigo-600 border-2 border-stone-900 flex items-center justify-center group-hover:border-indigo-600 transition-colors">
            <span className="text-white font-bold">{creator.display_name?.charAt(0).toUpperCase()}</span>
          </div>
        )}
        <div className="min-w-0">
          <p className="font-bold text-stone-900 truncate group-hover:text-indigo-600">{creator.display_name}</p>
          <div className="flex items-center gap-4 text-xs text-stone-500 font-medium">
            <span>@{creator.username}</span>
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {creator.followers_count} followers
            </span>
          </div>
        </div>
      </Link>

      <div className="text-right">
        <p className="font-black text-xl text-indigo-600">
          {Number(creator.total_tokens_earned).toFixed(0)}
        </p>
        <p className="text-xs font-bold text-stone-400 uppercase tracking-wide">Earned</p>
      </div>
    </Card>
  );
}

function SpenderCard({ spender, rank }: { spender: any; rank: number }) {
  const getRankStyle = (r: number) => {
    switch (r) {
      case 1: return "bg-indigo-100 text-indigo-700 border-indigo-500";
      case 2: return "bg-stone-200 text-stone-700 border-stone-400";
      case 3: return "bg-blue-100 text-blue-700 border-blue-400";
      default: return "bg-white text-stone-500 border-stone-200";
    }
  };

  return (
    <Card className="p-4 border-2 border-stone-900 flex items-center gap-4 transition-transform hover:-translate-y-0.5">
      <div className={cn(
        "w-10 h-10 rounded-lg flex items-center justify-center font-black text-lg border-2",
        getRankStyle(rank)
      )}>
        #{rank}
      </div>
      
      <Link href={`/profile/${spender.username}`} className="flex items-center gap-3 flex-1 min-w-0 group">
        {spender.avatar_url ? (
          <img
            src={spender.avatar_url}
            alt={spender.username}
            className="w-12 h-12 rounded-full border-2 border-stone-900 object-cover group-hover:border-indigo-600 transition-colors"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-indigo-600 border-2 border-stone-900 flex items-center justify-center group-hover:border-indigo-600 transition-colors">
            <span className="text-white font-bold">{spender.display_name?.charAt(0).toUpperCase()}</span>
          </div>
        )}
        <div className="min-w-0">
          <p className="font-bold text-stone-900 truncate group-hover:text-indigo-600">{spender.display_name}</p>
          <div className="flex items-center gap-4 text-xs text-stone-500 font-medium">
            <span>@{spender.username}</span>
          </div>
        </div>
      </Link>

      <div className="text-right">
        <p className="font-black text-xl text-rose-600">
          {Number(spender.tokens_spent_lifetime).toFixed(0)}
        </p>
        <p className="text-xs font-bold text-stone-400 uppercase tracking-wide">Spent</p>
      </div>
    </Card>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-12 bg-white border-2 border-stone-900 rounded-xl">
      <Medal className="w-12 h-12 text-stone-300 mx-auto mb-3" />
      <p className="text-stone-500 font-medium">Not enough data for leaderboard yet.</p>
    </div>
  );
}
