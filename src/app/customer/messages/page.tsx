import { auth } from "@/auth";
import { NewOrderButton } from "@/components/new-order-button";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notification-center";
import { prisma } from "@/lib/prisma";
import { RoleName } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";

export default async function CustomerMessagesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== RoleName.CUSTOMER) redirect("/dashboard");

  const orders = await prisma.order.findMany({
    where: { customerId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      conversation: {
        select: {
          id: true,
          updatedAt: true,
          messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true } },
        },
      },
      quotes: { orderBy: { revision: "desc" }, take: 1, select: { status: true } },
    },
  });

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <BrandLogo href="/customer" />
            <Link href="/customer/messages" className="text-sm font-bold text-orange-600">Design chat</Link>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="font-bold">{session.user.name}</span>
            <NotificationCenter />
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-6 py-8">
        <Link href="/customer" className="text-sm font-bold text-orange-600">← Customer dashboard</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black">Your orders</h1>
            <p className="mt-2 text-slate-600">Open an order to chat with the design team, review quotes, and track production.</p>
          </div>
          <NewOrderButton />
        </div>
        <div className="mt-6 space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/customer/messages/${order.conversationId}`}
              className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-orange-300"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-black">{order.orderNumber}</h2>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">
                  {order.quotes[0]?.status === "SENT" ? "Quote awaiting approval" :
                    order.quotes[0]?.status === "ACCEPTED" ? "Quote accepted" :
                      order.quotes[0]?.status === "REJECTED" ? "Quote changes requested" : "Quote in progress"}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-slate-600">{order.conversation.messages[0]?.body || "No messages yet"}</p>
              <p className="mt-3 text-xs text-slate-400">Last updated {order.conversation.updatedAt.toLocaleString()}</p>
            </Link>
          ))}
          {orders.length === 0 && (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-bold">You haven’t started an order yet.</p>
              <p className="mt-2 text-sm text-slate-500">Start an order to send your jersey brief to the design team.</p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
