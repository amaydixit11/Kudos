"use client";

import { useAuth, useMyPage } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  User, 
  Settings as SettingsIcon, 
  LogOut, 
  Shield, 
  HelpCircle, 
  ChevronRight,
  Moon,
  Bell
} from "lucide-react";
import Link from "next/link";

export default function SettingsPage() {
  const { logout } = useAuth();
  const { data: page, isLoading } = useMyPage();

  if (isLoading) {
    return (
      <div className="py-6 space-y-4">
        <Skeleton className="h-24 bg-stone-200 border-2 border-stone-300 rounded-xl" />
        <Skeleton className="h-16 bg-stone-200 border-2 border-stone-300 rounded-xl" />
        <Skeleton className="h-16 bg-stone-200 border-2 border-stone-300 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="py-6 space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-stone-900 mb-2 flex items-center gap-2">
          <SettingsIcon className="w-8 h-8 text-stone-400" />
          Settings
        </h1>
        <p className="text-stone-600 font-medium">Manage your account and preferences</p>
      </div>

      {/* Profile Section */}
      <section>
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider mb-3 px-1">Account</h2>
        <Card className="border-2 border-stone-900 overflow-hidden divide-y-2 divide-stone-100">
          <Link href={`/profile/${page?.username}`} className="flex items-center justify-between p-4 hover:bg-stone-50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-100 p-2 rounded-lg border-2 border-indigo-200">
                <User className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <p className="font-bold text-stone-900">Edit Profile</p>
                <p className="text-xs text-stone-500 font-medium">Change avatar, name, bio</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-stone-400" />
          </Link>
          <div className="flex items-center justify-between p-4 hover:bg-stone-50 transition-colors cursor-not-allowed opacity-60">
             <div className="flex items-center gap-3">
              <div className="bg-stone-100 p-2 rounded-lg border-2 border-stone-200">
                <Shield className="w-5 h-5 text-stone-600" />
              </div>
              <div>
                <p className="font-bold text-stone-900">Privacy & Safety</p>
                <p className="text-xs text-stone-500 font-medium">Manage blocked users (Coming soon)</p>
              </div>
            </div>
            {/* <ChevronRight className="w-5 h-5 text-stone-400" /> */}
          </div>
        </Card>
      </section>

      {/* Preferences Section */}
      <section>
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider mb-3 px-1">Preferences</h2>
        <Card className="border-2 border-stone-900 overflow-hidden divide-y-2 divide-stone-100">
           <div className="flex items-center justify-between p-4 hover:bg-stone-50 transition-colors cursor-not-allowed opacity-60">
            <div className="flex items-center gap-3">
              <div className="bg-purple-100 p-2 rounded-lg border-2 border-purple-200">
                <Bell className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="font-bold text-stone-900">Notifications</p>
                <p className="text-xs text-stone-500 font-medium">Push and email settings (Coming soon)</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between p-4 bg-stone-50">
            <div className="flex items-center gap-3">
              <div className="bg-stone-800 p-2 rounded-lg border-2 border-stone-900">
                <Moon className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-stone-900">Appearance</p>
                <p className="text-xs text-stone-500 font-medium">Neobrutalist Light Mode (Default)</p>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* Support Section */}
      <section>
        <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider mb-3 px-1">Support</h2>
        <Card className="border-2 border-stone-900 overflow-hidden divide-y-2 divide-stone-100">
           <Link href="#" className="flex items-center justify-between p-4 hover:bg-stone-50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="bg-amber-100 p-2 rounded-lg border-2 border-amber-200">
                <HelpCircle className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="font-bold text-stone-900">Help Center</p>
                <p className="text-xs text-stone-500 font-medium">Get help with Kudos</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-stone-400" />
          </Link>
        </Card>
      </section>

      {/* Logout */}
      <div className="pt-4">
        <Button 
          variant="outline" 
          onClick={logout}
          className="w-full justify-center border-2 border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 hover:border-red-300 font-bold"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Log Out
        </Button>
        <p className="text-center text-xs text-stone-400 font-medium mt-4">
          Kudos v1.0.0 • Built with Next.js & Node
        </p>
      </div>
    </div>
  );
}
