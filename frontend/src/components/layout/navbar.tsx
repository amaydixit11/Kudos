"use client";

import Link from "next/link";
import { useAuth, useMyPage, useBalance } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Menu, X, Plus, Search, Wallet, Coins } from "lucide-react";
import { useState } from "react";

export function Navbar() {
  const { isAuthenticated, logout } = useAuth();
  const { data: page } = useMyPage();
  const { data: balanceData } = useBalance();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const balance = balanceData?.token_balance;

  return (
    <nav className="border-b border-border bg-background sticky top-0 z-50 shadow-sm">
      <div className="container-main flex items-center justify-between h-16">
        <Link href="/" className="font-bold text-2xl text-primary">
          Kudos
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center gap-6">
          {isAuthenticated ? (
            <>
              <Link
                href="/feed"
                className="text-sm hover:text-primary transition-colors"
              >
                Feed
              </Link>
              <Link
                href="/search"
                className="text-sm hover:text-primary transition-colors flex items-center gap-1"
              >
                <Search className="w-4 h-4" />
                Search
              </Link>
              <Link
                href="/compose"
                className="text-sm hover:text-primary transition-colors flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Create
              </Link>
              <Link
                href="/wallet"
                className="text-sm hover:text-primary transition-colors flex items-center gap-2"
              >
                <Coins className="w-4 h-4" />
                {balance !== undefined && (
                  <span className="font-semibold text-primary">
                    {balance.toFixed(1)}
                  </span>
                )}
              </Link>
              {page && (
                <Link
                  href={`/profile/${page.username}`}
                  className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                >
                  {page.avatar_url && (
                    <img
                      src={page.avatar_url}
                      alt={page.username}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  )}
                  <span className="text-sm font-medium">
                    {page.display_name}
                  </span>
                </Link>
              )}
              <Button onClick={logout} variant="outline" size="sm">
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/feed"
                className="text-sm hover:text-primary transition-colors"
              >
                Explore
              </Link>
              <Link
                href="/search"
                className="text-sm hover:text-primary transition-colors"
              >
                Search
              </Link>
              <Link href="/login">
                <Button size="sm">Login</Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border bg-background p-4 space-y-3">
          {isAuthenticated ? (
            <>
              {page && (
                <Link
                  href={`/profile/${page.username}`}
                  className="flex items-center gap-3 p-2 hover:bg-muted rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {page.avatar_url && (
                    <img
                      src={page.avatar_url}
                      alt={page.username}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  )}
                  <div>
                    <p className="font-semibold">{page.display_name}</p>
                    <p className="text-sm text-muted-foreground">
                      @{page.username}
                    </p>
                  </div>
                </Link>
              )}
              {balance !== undefined && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Balance</p>
                  <p className="text-lg font-bold text-primary flex items-center gap-1">
                    <Coins className="w-5 h-5" />
                    {balance.toFixed(1)} tokens
                  </p>
                </div>
              )}
              <Link
                href="/feed"
                className="block text-sm hover:text-primary transition-colors py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Feed
              </Link>
              <Link
                href="/search"
                className="block text-sm hover:text-primary transition-colors py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Search
              </Link>
              <Link
                href="/compose"
                className="block text-sm hover:text-primary transition-colors py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Create Post
              </Link>
              <Link
                href="/wallet"
                className="block text-sm hover:text-primary transition-colors py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Wallet
              </Link>
              <Button
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
                variant="outline"
                size="sm"
                className="w-full"
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/feed"
                className="block text-sm hover:text-primary transition-colors py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Explore
              </Link>
              <Link
                href="/search"
                className="block text-sm hover:text-primary transition-colors py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Search
              </Link>
              <Link
                href="/login"
                className="block"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Button size="sm" className="w-full">
                  Login
                </Button>
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
