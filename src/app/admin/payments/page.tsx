import { auth } from "@/auth";
import { BrandLogo } from "@/components/brand-logo";
import { LogoutButton } from "@/components/logout-button";
import { PaymentMethodManager } from "@/components/payment-method-manager";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notification-center";
import { canAccessAdmin } from "@/lib/permissions";
import { toPaymentMethodView } from "@/lib/payment-methods";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AdminPaymentsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessAdmin(session.user.role)) redirect("/customer");

  const methods = await prisma.paymentMethod.findMany({ orderBy: { createdAt: "asc" } });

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
      <div className="mx-auto max-w-5xl px-6 py-8">
        <Link href="/admin" className="text-sm font-bold text-orange-600">← Admin dashboard</Link>
        <h1 className="mt-4 text-3xl font-black">Payment settings</h1>
        <p className="mt-2 text-sm text-slate-600">
          Configure the third-party payment links and QR codes shown to customers. Payment receipt and verification remain manual.
        </p>
        <div className="mt-6">
          <PaymentMethodManager initialMethods={methods.map(toPaymentMethodView)} />
        </div>
      </div>
    </main>
  );
}
