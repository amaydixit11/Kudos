"use client";

import { useNotifications, useMarkAllNotificationsRead, useMarkNotificationRead } from "@/lib/queries";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Bell,
  MessageCircle,
  Coins,
  Sparkles,
  TrendingUp,
  RotateCcw,
  CheckCheck,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const { data, isLoading, isError } = useNotifications();
  const markAllRead = useMarkAllNotificationsRead();
  const markRead = useMarkNotificationRead();

  if (isLoading) {
    return (
      <div className="py-6 space-y-4">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20 bg-stone-200 border-2 border-stone-300" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-12 text-center text-red-600 font-bold bg-red-50 border-2 border-stone-900 rounded-xl">
        Failed to load notifications.
      </div>
    );
  }

  const notifications = data?.notifications || [];

  const getIcon = (type: string) => {
    switch (type) {
      case "token_earned":
        return <Coins className="w-5 h-5 text-indigo-600" />;
      case "comment_reply":
        return <MessageCircle className="w-5 h-5 text-emerald-600" />;
      case "tax_collected":
        return <TrendingUp className="w-5 h-5 text-stone-500" />;
      case "stipend_received":
        return <Sparkles className="w-5 h-5 text-amber-500" />;
      case "unlike_refund":
        return <RotateCcw className="w-5 h-5 text-stone-500" />;
      default:
        return <Bell className="w-5 h-5 text-stone-500" />;
    }
  };

  const handleMarkAllRead = () => {
    markAllRead.mutate();
  };

  return (
    <div className="py-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-black text-stone-900">Notifications</h1>
        {notifications.some(n => !n.is_read) && (
          <Button
            onClick={handleMarkAllRead}
            disabled={markAllRead.isPending}
            variant="outline"
            size="sm"
            className="border-2 border-stone-900 font-bold bg-white hover:bg-stone-100"
          >
            <CheckCheck className="w-4 h-4 mr-2" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <div className="text-center py-16 bg-white border-2 border-stone-900 rounded-xl">
            <div className="w-16 h-16 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto mb-4 border-2 border-stone-900">
              <Bell className="w-8 h-8 text-stone-400" />
            </div>
            <h3 className="font-bold text-lg text-stone-900">All caught up!</h3>
            <p className="text-stone-500">No new notifications to show.</p>
          </div>
        ) : (
          notifications.map((notification) => (
            <Card
              key={notification.notification_id}
              onClick={() => !notification.is_read && markRead.mutate(notification.notification_id)}
              className={cn(
                "p-4 border-2 border-stone-900 transition-all hover:-translate-y-0.5 cursor-pointer",
                notification.is_read ? "bg-white" : "bg-indigo-50 shadow-[4px_4px_0px_0px_rgba(79,70,229,0.2)]"
              )}
            >
              <div className="flex gap-4">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center border-2 border-stone-900 shrink-0",
                  notification.is_read ? "bg-stone-100" : "bg-white"
                )}>
                  {getIcon(notification.type)}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start gap-2">
                    <p className="font-bold text-stone-900">{notification.title}</p>
                    <span className="text-xs font-medium text-stone-400 whitespace-nowrap">
                      {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-stone-600 mt-1">{notification.message}</p>
                  {notification.reference_data && (
                    <div className="mt-2 p-3 bg-stone-100 border-2 border-stone-200 rounded-lg text-sm text-stone-500 italic">
                      "{notification.reference_data.content}..."
                    </div>
                  )}
                </div>
                {!notification.is_read && (
                  <div className="w-3 h-3 bg-indigo-600 rounded-full mt-2" />
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
