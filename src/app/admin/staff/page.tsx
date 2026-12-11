import { auth } from "@/auth";
import { BrandLogo } from "@/components/brand-logo";
import { LogoutButton } from "@/components/logout-button";
import { NotificationCenter } from "@/components/notification-center";
import { StaffManager } from "@/components/staff-manager";
import { ThemeToggle } from "@/components/theme-toggle";
import { canAccessAdmin } from "@/lib/permissions";
import { ensureProductionDepartments } from "@/lib/production-planning";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AdminStaffPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessAdmin(session.user.role)) redirect("/customer");
  await ensureProductionDepartments();
  const staff = await prisma.user.findMany({
    where: { role: "STAFF" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      active: true,
      staff: { select: { department: { select: { name: true, label: true } } } },
    },
  });
  const staffViews = staff.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    active: user.active,
    department: user.staff?.department.name ?? null,
    departmentLabel: user.staff?.department.label ?? "No department",
  }));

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
        <h1 className="mt-4 text-3xl font-black">Production staff</h1>
        <p className="mt-2 text-sm text-slate-600">Create accounts, assign departments, and add staff members to production stages.</p>
        <div className="mt-6">
          <StaffManager initialStaff={staffViews} />
        </div>
      </div>
    </main>
  );
}
