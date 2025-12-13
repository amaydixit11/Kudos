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
    <nav className="border-b-2 border-stone-900 bg-stone-50 sticky top-0 z-50">
      <div className="container-main flex items-center justify-between h-16">
        <Link href="/" className="font-black text-2xl text-indigo-600">
          Kudos
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center gap-6">
          {isAuthenticated ? (
            <>
              <Link
                href="/feed"
                className="text-sm font-medium hover:text-indigo-600 transition-colors text-stone-600"
              >
                Feed
              </Link>
              <Link
                href="/search"
                className="text-sm font-medium hover:text-indigo-600 transition-colors flex items-center gap-1 text-stone-600"
              >
                <Search className="w-4 h-4" />
                Search
              </Link>
              <Link
                href="/compose"
                className="text-sm font-medium hover:text-indigo-600 transition-colors flex items-center gap-1 text-stone-600"
              >
                <Plus className="w-4 h-4" />
                Create
              </Link>
              <Link
                href="/wallet"
                className="text-sm font-medium hover:text-indigo-600 transition-colors flex items-center gap-2 text-stone-600"
              >
                <Coins className="w-4 h-4" />
                {balance !== undefined && (
                  <span className="font-bold text-indigo-600">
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
                      className="w-8 h-8 rounded-full object-cover border-2 border-stone-900"
                    />
                  )}
                  <span className="text-sm font-bold text-stone-900">
                    {page.display_name}
                  </span>
                </Link>
              )}
              <Button onClick={logout} variant="outline" size="sm" className="border-2 border-stone-900 font-bold hover:bg-stone-100">
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/feed"
                className="text-sm font-medium hover:text-indigo-600 transition-colors text-stone-600"
              >
                Explore
              </Link>
              <Link
                href="/search"
                className="text-sm font-medium hover:text-indigo-600 transition-colors text-stone-600"
              >
                Search
              </Link>
              <Link href="/login">
                <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900">Login</Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2 hover:bg-stone-100 rounded-lg"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? (
            <X className="w-6 h-6 text-stone-900" />
          ) : (
            <Menu className="w-6 h-6 text-stone-900" />
          )}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t-2 border-stone-200 bg-white p-4 space-y-3">
          {isAuthenticated ? (
            <>
              {page && (
                <Link
                  href={`/profile/${page.username}`}
                  className="flex items-center gap-3 p-2 hover:bg-stone-100 rounded-lg transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {page.avatar_url && (
                    <img
                      src={page.avatar_url}
                      alt={page.username}
                      className="w-10 h-10 rounded-full object-cover border-2 border-stone-900"
                    />
                  )}
                  <div>
                    <p className="font-bold text-stone-900">{page.display_name}</p>
                    <p className="text-sm text-stone-500">
                      @{page.username}
                    </p>
                  </div>
                </Link>
              )}
              {balance !== undefined && (
                <div className="p-3 bg-indigo-50 rounded-lg border-2 border-stone-900">
                  <p className="text-sm text-stone-600 font-medium">Balance</p>
                  <p className="text-lg font-black text-indigo-600 flex items-center gap-1">
                    <Coins className="w-5 h-5" />
                    {balance.toFixed(1)} tokens
                  </p>
                </div>
              )}
              <Link
                href="/feed"
                className="block text-sm font-medium hover:text-indigo-600 transition-colors py-2 text-stone-700"
                onClick={() => setMobileMenuOpen(false)}
              >
                Feed
              </Link>
              <Link
                href="/search"
                className="block text-sm font-medium hover:text-indigo-600 transition-colors py-2 text-stone-700"
                onClick={() => setMobileMenuOpen(false)}
              >
                Search
              </Link>
              <Link
                href="/compose"
                className="block text-sm font-medium hover:text-indigo-600 transition-colors py-2 text-stone-700"
                onClick={() => setMobileMenuOpen(false)}
              >
                Create Post
              </Link>
              <Link
                href="/wallet"
                className="block text-sm font-medium hover:text-indigo-600 transition-colors py-2 text-stone-700"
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
                className="w-full border-2 border-stone-900 font-bold"
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/feed"
                className="block text-sm font-medium hover:text-indigo-600 transition-colors py-2 text-stone-700"
                onClick={() => setMobileMenuOpen(false)}
              >
                Explore
              </Link>
              <Link
                href="/search"
                className="block text-sm font-medium hover:text-indigo-600 transition-colors py-2 text-stone-700"
                onClick={() => setMobileMenuOpen(false)}
              >
                Search
              </Link>
              <Link
                href="/login"
                className="block"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Button size="sm" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold border-2 border-stone-900">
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
