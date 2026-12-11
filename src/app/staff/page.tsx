import { auth } from "@/auth";
import { canAccessStaff } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { ClipboardList, Clock3, ImageIcon } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo } from "@/components/brand-logo";
import { NotificationCenter } from "@/components/notification-center";
import { StaffTaskQueue } from "@/components/staff-task-queue";
import { createStaffDeadlineReminders } from "@/lib/production-planning";
import { prisma } from "@/lib/prisma";
import { ProductionStatus } from "@prisma/client";

export default async function StaffDashboard() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessStaff(session.user.role)) redirect("/customer");
  await createStaffDeadlineReminders(session.user.id);
  const taskRecords = await prisma.productionStage.findMany({
    where: { assignedToId: session.user.id },
    orderBy: [{ dueAt: "asc" }, { updatedAt: "desc" }],
    include: {
      conversation: {
        select: {
          customer: { select: { name: true } },
          order: { select: { orderNumber: true } },
        },
      },
    },
  });
  const now = new Date();
  const tasks = taskRecords.map((task) => ({
    id: task.id,
    conversationId: task.conversationId,
    stage: task.stage,
    status: task.status,
    dueAt: task.dueAt?.toISOString() ?? null,
    overdue: !!task.dueAt && task.dueAt < now && task.status !== ProductionStatus.COMPLETED,
    orderNumber: task.conversation.order?.orderNumber ?? "Legacy order",
    customerName: task.conversation.customer.name,
  }));
  const dueTodayCount = tasks.filter((task) =>
    task.dueAt &&
    task.status !== ProductionStatus.COMPLETED &&
    new Date(task.dueAt).toDateString() === new Date().toDateString(),
  ).length;
  const overdueCount = tasks.filter((task) =>
    task.overdue,
  ).length;

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <BrandLogo roleLabel="PRODUCTION" inverted />
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-300">{session.user.name}</span>
            <NotificationCenter inverted />
            <ThemeToggle inverted />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <p className="text-sm font-bold text-orange-600">TASK QUEUE</p>
        <h1 className="mt-1 text-3xl font-black">Production dashboard</h1>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            ["Assigned tasks", String(tasks.filter((task) => task.status !== ProductionStatus.COMPLETED).length), ClipboardList],
            ["Due today", String(dueTodayCount), Clock3],
            ["Overdue tasks", String(overdueCount), ImageIcon],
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
        <StaffTaskQueue initialTasks={tasks} />
      </div>
    </main>
  );
}
