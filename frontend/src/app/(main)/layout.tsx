"use client";

import type React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { RightSidebar } from "@/components/layout/right-sidebar";
import { WatchHeader } from "@/components/layout/watch-header";
import { WATCH_ONLY } from "@/lib/utils/constants";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (WATCH_ONLY) {
    return (
      <div className="min-h-screen bg-stone-100">
        <WatchHeader />
        <main className="mx-auto max-w-2xl px-4 pb-12">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex justify-center min-h-screen bg-stone-100">
      {/* Desktop Sidebar (Left) */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="w-full md:max-w-xl lg:max-w-2xl min-h-screen bg-white border-x-2 border-stone-200">
        {children}
      </main>

      {/* Right Sidebar */}
      <RightSidebar />

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
