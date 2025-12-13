"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, useMyPage } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import {
  Home,
  Search,
  Wallet,
  User,
  LogOut,
  MoreHorizontal,
  Bell,
  PenSquare,
  Sparkles,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();
  const { logout, isAuthenticated } = useAuth();
  const { data: page } = useMyPage();

  const links = [
    { href: "/feed", label: "Home", icon: Home },
    { href: "/search", label: "Explore", icon: Search },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/wallet", label: "Wallet", icon: Wallet },
    {
      href: page ? `/profile/${page.username}` : "/login",
      label: "Profile",
      icon: User,
    },
  ];

  return (
    <aside className="hidden md:flex flex-col w-[280px] h-screen sticky top-0 border-r border-slate-800 bg-slate-950/80 backdrop-blur-xl p-4">
      {/* Logo */}
      <div className="px-4 py-4 mb-2">
        <Link href="/feed" className="flex items-center gap-3 group">
          <div className="w-10 h-10 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-teal-500/20 group-hover:shadow-teal-500/40 transition-all">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-2xl font-bold bg-gradient-to-r from-teal-400 to-emerald-400 bg-clip-text text-transparent">
            Kudos
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 mt-4">
        {links.map((link) => {
          const isActive = pathname === link.href || pathname.startsWith(link.href + "/");
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-4 px-4 py-3.5 rounded-xl text-lg transition-all duration-200 group relative",
                isActive
                  ? "text-white bg-gradient-to-r from-teal-500/20 to-emerald-500/10 font-semibold"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/50"
              )}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-gradient-to-b from-teal-400 to-emerald-500 rounded-full" />
              )}
              <link.icon className={cn(
                "w-6 h-6 transition-all",
                isActive ? "text-teal-400" : "group-hover:text-teal-400"
              )} />
              <span>{link.label}</span>
            </Link>
          );
        })}

        {isAuthenticated && (
          <div className="pt-4 px-2">
            <Link href="/compose">
              <Button className="w-full h-12 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold rounded-xl shadow-lg shadow-teal-500/25 transition-all duration-300">
                <PenSquare className="w-5 h-5 mr-2" />
                Create Post
              </Button>
            </Link>
          </div>
        )}
      </nav>

      {/* User Dropdown */}
      {page && (
        <div className="mt-auto pt-4 border-t border-slate-800">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center justify-between w-full p-3 rounded-xl hover:bg-slate-800/50 transition-colors text-left group">
                <div className="flex items-center gap-3">
                  {page.avatar_url ? (
                    <img
                      src={page.avatar_url}
                      alt={page.username}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-700"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center">
                      <span className="text-white font-semibold text-sm">
                        {page.display_name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white truncate">{page.display_name}</p>
                    <p className="text-sm text-slate-400 truncate">
                      @{page.username}
                    </p>
                  </div>
                </div>
                <MoreHorizontal className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-slate-900 border-slate-700">
              <DropdownMenuItem asChild>
                <Link href={`/profile/${page.username}`} className="cursor-pointer">
                  <User className="w-4 h-4 mr-2" />
                  View Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/wallet" className="cursor-pointer">
                  <Wallet className="w-4 h-4 mr-2" />
                  Wallet
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-slate-700" />
              <DropdownMenuItem onClick={logout} className="text-red-400 focus:text-red-400 cursor-pointer">
                <LogOut className="w-4 h-4 mr-2" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {!isAuthenticated && (
        <div className="mt-auto pt-4">
          <Link href="/login">
            <Button className="w-full h-12 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold rounded-xl shadow-lg shadow-teal-500/25">
              Sign In
            </Button>
          </Link>
        </div>
      )}
    </aside>
  );
}
