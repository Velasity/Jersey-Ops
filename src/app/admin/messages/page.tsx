import { auth } from "@/auth";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notification-center";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export default async function AdminMessagesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessAdmin(session.user.role)) redirect("/customer");

  const conversations = await prisma.conversation.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      customer: { select: { id: true, name: true, email: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true, author: { select: { role: true } } },
      },
      _count: { select: { mockups: true } },
    },
  });

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <BrandLogo href="/admin" roleLabel="ADMIN" inverted />
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-300">{session.user.name}</span>
            <NotificationCenter inverted />
            <ThemeToggle inverted />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-10">
        <Link href="/admin" className="text-sm font-bold text-orange-600">← Admin dashboard</Link>
        <div className="mt-4 flex items-center gap-3">
          <MessageCircle className="text-orange-500" />
          <h1 className="text-3xl font-black">Customer design conversations</h1>
        </div>
        <p className="mt-2 text-slate-600">Review jersey briefs, reply to customers, and send mockups for approval.</p>

        <div className="mt-7 space-y-3">
          {conversations.map((conversation) => {
            const latestMessage = conversation.messages[0];
            return (
              <Link
                key={conversation.id}
                href={`/admin/messages/${conversation.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-orange-300 hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-black">{conversation.customer.name}</h2>
                    <p className="mt-1 text-sm text-slate-500">{conversation.customer.email}</p>
                  </div>
                  <time className="text-xs text-slate-400">{conversation.updatedAt.toLocaleString()}</time>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-slate-700">
                  {latestMessage ? latestMessage.body : "No messages yet"}
                </p>
                <div className="mt-3 flex gap-4 text-xs font-semibold text-slate-500">
                  <span>{latestMessage?.author.role === "CUSTOMER" ? "Customer replied" : latestMessage ? "Admin reply" : "New inquiry"}</span>
                  <span>{conversation._count.mockups} mockup{conversation._count.mockups === 1 ? "" : "s"}</span>
                </div>
              </Link>
            );
          })}
          {conversations.length === 0 && (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="font-bold">No customer conversations yet</p>
              <p className="mt-2 text-sm text-slate-500">Conversations will appear when customers open their design chat.</p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
