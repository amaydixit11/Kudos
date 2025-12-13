"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMyPage } from "@/lib/queries";
import {
  Home,
  Search,
  PlusSquare,
  Wallet,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const { data: page } = useMyPage();

  const links = [
    { href: "/feed", label: "Home", icon: Home },
    { href: "/search", label: "Explore", icon: Search },
    { href: "/compose", label: "Create", icon: PlusSquare, isAction: true },
    { href: "/wallet", label: "Wallet", icon: Wallet },
    {
      href: page ? `/profile/${page.username}` : "/login",
      label: "Profile",
      icon: User,
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 border-t-2 border-stone-900 bg-stone-50 z-50 pb-safe">
      <div className="flex justify-around items-center h-16">
        {links.map((link) => {
          const isActive = pathname === link.href;
          
          if (link.isAction) {
            return (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center justify-center -mt-4"
              >
                <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center border-2 border-stone-900 neo-shadow-sm">
                  <link.icon className="w-6 h-6 text-white" />
                </div>
              </Link>
            );
          }

          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full space-y-0.5 transition-colors",
                isActive ? "text-indigo-600" : "text-stone-400"
              )}
            >
              <link.icon className={cn("w-6 h-6", isActive && "text-indigo-600")} />
              <span className={cn("text-[10px] font-bold", isActive ? "text-indigo-600" : "text-stone-500")}>{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
