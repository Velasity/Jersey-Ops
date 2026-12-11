import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Bell, PackagePlus, ReceiptText, Shirt } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NewOrderButton } from "@/components/new-order-button";
import { NotificationCenter } from "@/components/notification-center";
import { RoleName } from "@prisma/client";
import { BrandLogo } from "@/components/brand-logo";
import { CustomerPaymentOptions } from "@/components/customer-payment-options";
import { toPaymentMethodView } from "@/lib/payment-methods";
import { prisma } from "@/lib/prisma";
import { formatMoney, getPaymentAmounts, getQuoteTotalMinor } from "@/lib/order-pricing";

export default async function CustomerDashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== RoleName.CUSTOMER) redirect("/dashboard");
  const [orders, paymentMethods, unreadNotifications] = await Promise.all([
    prisma.order.findMany({
      where: { customerId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        quotes: { orderBy: { revision: "desc" }, take: 1, include: { items: true } },
        conversation: {
          select: {
            id: true,
            updatedAt: true,
            messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true } },
            paymentEvents: { orderBy: { createdAt: "desc" }, select: { kind: true, action: true } },
          },
        },
      },
    }),
    prisma.paymentMethod.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.notification.count({ where: { userId: session.user.id, read: false } }),
  ]);
  const activeOrders = orders.filter((order) => order.fulfillmentStatus !== "COMPLETED");
  const awaitingQuoteApproval = orders.filter((order) => order.quotes[0]?.status === "SENT");
  const paymentsDue = orders.filter((order) => {
    const quote = order.quotes[0];
    if (quote?.status !== "ACCEPTED") return false;
    const latestPayments = new Map<string, string>();
    for (const payment of order.conversation.paymentEvents) {
      if (!latestPayments.has(payment.kind)) latestPayments.set(payment.kind, payment.action);
    }
    return latestPayments.get("DEPOSIT") !== "VERIFIED" || latestPayments.get("BALANCE") !== "VERIFIED";
  });

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <BrandLogo />
          <div className="flex items-center gap-4 text-sm">
            <Link href="/customer/messages" className="text-sm font-bold text-orange-600">Orders</Link>
            <span className="font-bold">{session.user.name}</span>
            <NotificationCenter />
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-orange-600">CUSTOMER DASHBOARD</p>
            <h1 className="mt-1 text-3xl font-black">Good to see you, {session.user.name?.split(" ")[0]}</h1>
          </div>
          <NewOrderButton label="Start a new order" />
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Active orders", String(activeOrders.length), PackagePlus],
            ["Awaiting quote approval", String(awaitingQuoteApproval.length), Shirt],
            ["Payments due", String(paymentsDue.length), ReceiptText],
            ["Unread notifications", String(unreadNotifications), Bell],
          ].map(([label, value, Icon]) => (
            <div key={label as string} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-500">{label as string}</span>
                <Icon size={20} className="text-orange-500" />
              </div>
              <p className="mt-4 text-3xl font-black">{value as string}</p>
            </div>
          ))}
        </div>
        <section className="mt-6">
          <h2 className="text-xl font-black">Your orders</h2>
          {orders.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <PackagePlus className="mx-auto text-slate-300" size={40} />
              <p className="mt-3 font-bold">No jersey orders yet</p>
              <p className="mt-1 text-sm text-slate-500">Start an order to share your design brief and get a quote.</p>
            </div>
          ) : (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {orders.map((order) => {
                const quote = order.quotes[0];
                const total = quote ? getQuoteTotalMinor(quote) : null;
                const payments = new Map<string, string>();
                for (const event of order.conversation.paymentEvents) {
                  if (!payments.has(event.kind)) payments.set(event.kind, event.action);
                }
                const paymentAmounts = total === null ? null : getPaymentAmounts(total);
                return (
                  <Link
                    key={order.id}
                    href={`/customer/messages/${order.conversationId}`}
                    className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-orange-300 hover:shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">{order.orderNumber}</h3>
                        <p className="mt-1 text-xs text-slate-500">Updated {order.conversation.updatedAt.toLocaleDateString()}</p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">
                        {quote?.status === "SENT" ? "Quote awaiting approval" :
                          quote?.status === "ACCEPTED" ? "Quote accepted" :
                            quote?.status === "REJECTED" ? "Quote changes requested" : "Quote in progress"}
                      </span>
                    </div>
                    {quote && total !== null && paymentAmounts && (
                      <p className="mt-4 text-sm font-semibold text-slate-700">
                        Quote total: {formatMoney(quote.currency, total)} · Deposit: {formatMoney(quote.currency, paymentAmounts.depositMinor)}
                      </p>
                    )}
                    {order.dueAt && <p className="mt-2 text-sm text-slate-500">Due {order.dueAt.toLocaleDateString()}</p>}
                    <p className="mt-3 line-clamp-2 text-sm text-slate-500">{order.conversation.messages[0]?.body || "No messages yet"}</p>
                    <span className="mt-4 inline-block text-sm font-bold text-orange-600">View order →</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
        <CustomerPaymentOptions initialMethods={paymentMethods.map(toPaymentMethodView)} />
      </div>
    </main>
  );
}
