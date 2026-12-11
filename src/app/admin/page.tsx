import { auth } from "@/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { Activity, ClipboardCheck, Package, Users } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notification-center";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { prisma } from "@/lib/prisma";
import { ProductionStatus, PaymentProofStatus, RoleName } from "@prisma/client";

export default async function AdminDashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessAdmin(session.user.role)) redirect("/customer");
  const now = new Date();
  const [totalOrders, pendingPayments, activeProduction, customerCount, paymentQueue, overdueStages] = await Promise.all([
    prisma.order.count(),
    prisma.paymentSubmission.count({ where: { status: PaymentProofStatus.PENDING } }),
    prisma.productionStage.count({ where: { status: { in: [ProductionStatus.IN_PROGRESS, ProductionStatus.ON_HOLD, ProductionStatus.NEEDS_ATTENTION] } } }),
    prisma.user.count({ where: { role: RoleName.CUSTOMER } }),
    prisma.paymentSubmission.findMany({
      where: { status: PaymentProofStatus.PENDING },
      orderBy: { createdAt: "asc" },
      take: 5,
      include: { order: { select: { orderNumber: true, conversationId: true, customer: { select: { name: true } } } } },
    }),
    prisma.productionStage.findMany({
      where: { dueAt: { lte: now }, status: { not: ProductionStatus.COMPLETED } },
      orderBy: { dueAt: "asc" },
      take: 5,
      include: { conversation: { select: { id: true, order: { select: { orderNumber: true } } } } },
    }),
  ]);

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <BrandLogo roleLabel="ADMIN" inverted />
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-300">{session.user.name}</span>
            <NotificationCenter inverted />
            <ThemeToggle inverted />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <p className="text-sm font-bold text-orange-600">OPERATIONS OVERVIEW</p>
        <h1 className="mt-1 text-3xl font-black">Admin dashboard</h1>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Total orders", String(totalOrders), Package],
            ["Pending payments", String(pendingPayments), ClipboardCheck],
            ["Active production", String(activeProduction), Activity],
            ["Customers", String(customerCount), Users],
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
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-black">Payment verification queue</h2>
            <div className="mt-4 space-y-3">
              {paymentQueue.map((payment) => (
                <Link key={payment.id} href={`/admin/messages/${payment.order.conversationId}#payments`} className="block rounded-lg border border-slate-200 p-3 hover:border-orange-300">
                  <p className="text-sm font-bold">{payment.order.orderNumber} · {payment.kind.toLowerCase()} receipt</p>
                  <p className="mt-1 text-xs text-slate-500">{payment.order.customer.name} · Submitted {payment.createdAt.toLocaleString()}</p>
                </Link>
              ))}
              {paymentQueue.length === 0 && <p className="py-5 text-center text-sm text-slate-500">No receipts waiting for review.</p>}
            </div>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-black">Production bottlenecks</h2>
            <div className="mt-4 space-y-3">
              {overdueStages.map((stage) => (
                <Link key={stage.id} href={`/admin/messages/${stage.conversation.id}`} className="block rounded-lg border border-slate-200 p-3 hover:border-orange-300">
                  <p className="text-sm font-bold">{stage.conversation.order?.orderNumber ?? "Legacy order"} · {stage.stage.replace(/_/g, " ")}</p>
                  <p className="mt-1 text-xs font-semibold text-red-700">Overdue since {stage.dueAt?.toLocaleDateString()}</p>
                </Link>
              ))}
              {overdueStages.length === 0 && <p className="py-5 text-center text-sm text-slate-500">No overdue production stages.</p>}
            </div>
          </section>
        </div>
        <Link href="/admin/messages" className="mt-6 flex items-center justify-between rounded-xl border border-orange-200 bg-white p-5 transition hover:border-orange-400">
          <div>
            <h2 className="font-black">Customer design conversations</h2>
            <p className="mt-1 text-sm text-slate-500">Reply to jersey briefs and send mockups for approval.</p>
          </div>
          <span className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-white">Open inbox</span>
        </Link>
        <Link href="/admin/payments" className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-orange-300">
          <div>
            <h2 className="font-black">Payment options</h2>
            <p className="mt-1 text-sm text-slate-500">Manage Zelle, Venmo, GCash, and Maya links or QR codes shown to customers.</p>
          </div>
          <span className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold">Manage payments</span>
        </Link>
        <Link href="/admin/staff" className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-orange-300">
          <div>
            <h2 className="font-black">Production staff</h2>
            <p className="mt-1 text-sm text-slate-500">Create staff accounts and manage department-based stage assignments.</p>
          </div>
          <span className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold">Manage staff</span>
        </Link>
      </div>
    </main>
  );
}
