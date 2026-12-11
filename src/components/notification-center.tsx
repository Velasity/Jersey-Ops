"use client";

import { Bell } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type NotificationView = {
  id: string;
  title: string;
  message: string;
  href: string | null;
  read: boolean;
  createdAt: string;
};

export function NotificationCenter({ inverted = false }: { inverted?: boolean }) {
  const [notifications, setNotifications] = useState<NotificationView[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load notifications.");
      setNotifications(result.notifications as NotificationView[]);
      setUnreadCount(result.unreadCount as number);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh notifications.");
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(refresh, 15000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function markRead(id: string) {
    const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error || "Could not mark notification as read.");
      return;
    }
    setNotifications((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
    setUnreadCount((current) => Math.max(0, current - 1));
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`${unreadCount} unread notifications`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`relative grid h-10 w-10 place-items-center rounded-lg border ${
          inverted
            ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        }`}
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-orange-500 px-1 text-[10px] font-black text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl">
          <header className="border-b border-slate-200 px-4 py-3">
            <h2 className="font-black">Notifications</h2>
            <p className="text-xs text-slate-500">{unreadCount} unread</p>
          </header>
          <div className="max-h-96 overflow-y-auto">
            {notifications.map((item) => (
              <article key={item.id} className={`border-b border-slate-100 p-4 ${item.read ? "opacity-70" : "bg-orange-50/60"}`}>
                <h3 className="text-sm font-bold">{item.title}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-600">{item.message}</p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <time className="text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</time>
                  {!item.read && (
                    <button type="button" onClick={() => void markRead(item.id)} className="text-xs font-bold text-orange-600">
                      Mark read
                    </button>
                  )}
                  {item.href && (
                    <a href={item.href} onClick={() => { if (!item.read) void markRead(item.id); }} className="text-xs font-bold text-orange-600">
                      Open
                    </a>
                  )}
                </div>
              </article>
            ))}
            {notifications.length === 0 && <p className="p-6 text-center text-sm text-slate-500">You’re all caught up.</p>}
          </div>
          {error && <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">{error}</p>}
        </section>
      )}
    </div>
  );
}
