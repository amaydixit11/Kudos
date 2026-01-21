"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, useMyPage } from "@/lib/queries";
import { useUnreadNotificationsCount } from "@/lib/queries";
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
  Bookmark,
  Crown,
  BarChart2,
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
  const { data: unreadData } = useUnreadNotificationsCount();
  const unreadCount = unreadData?.count || 0;

  const links = [
    { href: "/feed", label: "Home", icon: Home },
    { href: "/search", label: "Explore", icon: Search },
    { href: "/leaderboard", label: "Leaderboards", icon: Crown },
    { href: "/analytics", label: "Analytics", icon: BarChart2 },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
    { href: "/wallet", label: "Wallet", icon: Wallet },
    {
      href: page ? `/profile/${page.username}` : "/login",
      label: "Profile",
      icon: User,
    },
  ];

  return (
    <aside className="hidden md:flex flex-col w-[280px] h-screen sticky top-0 border-r-2 border-stone-900 bg-stone-50 p-4">
      {/* Logo */}
      <div className="px-4 py-4 mb-2">
        <Link href="/feed" className="flex items-center gap-3 group">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center border-2 border-stone-900 group-hover:-translate-y-0.5 transition-transform">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-2xl font-black text-stone-900">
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
                "flex items-center gap-4 px-4 py-3.5 rounded-xl text-lg transition-all duration-150 group relative",
                isActive
                  ? "text-stone-900 bg-indigo-100 border-2 border-stone-900 font-bold"
                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-100 border-2 border-transparent"
              )}
            >
              <div className="relative">
                <link.icon className={cn(
                  "w-6 h-6 transition-colors",
                  isActive ? "text-indigo-600" : "group-hover:text-indigo-600"
                )} />
                {link.label === "Notifications" && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full px-1 border-2 border-stone-50">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </div>
              <span>{link.label}</span>
            </Link>
          );
        })}

        {isAuthenticated && (
          <div className="pt-4 px-2">
            <Link href="/compose">
              <Button className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl border-2 border-stone-900 neo-shadow-sm transition-all hover:-translate-y-0.5">
                <PenSquare className="w-5 h-5 mr-2" />
                Create Post
              </Button>
            </Link>
          </div>
        )}
      </nav>

      {/* User Dropdown */}
      {page && (
        <div className="mt-auto pt-4 border-t-2 border-stone-200">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center justify-between w-full p-3 rounded-xl hover:bg-stone-100 transition-colors text-left group border-2 border-transparent hover:border-stone-300">
                <div className="flex items-center gap-3">
                  {page.avatar_url ? (
                    <img
                      src={page.avatar_url}
                      alt={page.username}
                      className="w-10 h-10 rounded-full object-cover border-2 border-stone-900"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center border-2 border-stone-900">
                      <span className="text-white font-bold text-sm">
                        {page.display_name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-stone-900 truncate">{page.display_name}</p>
                    <p className="text-sm text-stone-500 truncate">
                      @{page.username}
                    </p>
                  </div>
                </div>
                <MoreHorizontal className="w-5 h-5 text-stone-400 group-hover:text-stone-900 transition-colors" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-white border-2 border-stone-900 rounded-xl">
              <DropdownMenuItem asChild>
                <Link href={`/profile/${page.username}`} className="cursor-pointer font-medium">
                  <User className="w-4 h-4 mr-2" />
                  View Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings" className="cursor-pointer font-medium">
                  <User className="w-4 h-4 mr-2" />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/wallet" className="cursor-pointer font-medium">
                  <Wallet className="w-4 h-4 mr-2" />
                  Wallet
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-stone-200" />
              <DropdownMenuItem onClick={logout} className="text-red-600 focus:text-red-600 cursor-pointer font-medium">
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
            <Button className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl border-2 border-stone-900 neo-shadow-sm">
              Sign In
            </Button>
          </Link>
        </div>
      )}
    </aside>
  );
}
