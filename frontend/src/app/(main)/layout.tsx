"use client";

import type React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { RightSidebar } from "@/components/layout/right-sidebar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-center min-h-screen bg-stone-100">
      {/* Desktop Sidebar (Left) */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="w-full md:max-w-xl lg:max-w-2xl min-h-screen bg-white border-x-2 border-stone-200 px-4 md:px-6 pb-24 md:pb-6">
        {children}
      </main>

      {/* Right Sidebar */}
      <RightSidebar />

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
