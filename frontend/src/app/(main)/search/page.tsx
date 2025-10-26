"use client";

import { useState, useEffect } from "react";
import { useSearchPages } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Search, Coins } from "lucide-react";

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
    <div className="container-main max-w-2xl py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Search Users</h1>
        <p className="text-muted-foreground">
          Find creators and connect with the community
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search by username or display name..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : query.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">
            Start typing to search for users
          </p>
        </Card>
      ) : users.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">
            No users found matching "{query}"
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {users.map((user: any) => (
            <Link key={user.page_id} href={`/profile/${user.username}`}>
              <Card className="p-4 hover:shadow-md transition-shadow cursor-pointer">
                <div className="flex gap-4 items-center">
                  {user.avatar_url && (
                    <img
                      src={user.avatar_url}
                      alt={user.username}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{user.display_name}</p>
                    <p className="text-sm text-muted-foreground">
                      @{user.username}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-primary flex items-center gap-1">
                      <Coins className="w-4 h-4" />
                      {user.total_tokens_earned.toFixed(1)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      tokens earned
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
