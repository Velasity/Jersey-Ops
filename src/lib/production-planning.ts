import { StaffDepartment } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { departmentLabels } from "@/lib/production-labels";

export async function ensureProductionDepartments() {
  const departments: Array<[StaffDepartment, string]> = [
    [StaffDepartment.DESIGN, departmentLabels.DESIGN],
    [StaffDepartment.PRINTING, departmentLabels.PRINTING],
    [StaffDepartment.PRESSING, departmentLabels.PRESSING],
    [StaffDepartment.CUTTING, departmentLabels.CUTTING],
    [StaffDepartment.SEWING, departmentLabels.SEWING],
    [StaffDepartment.QUALITY_CONTROL, departmentLabels.QUALITY_CONTROL],
    [StaffDepartment.PACKAGING_DELIVERY, departmentLabels.PACKAGING_DELIVERY],
  ];
  return prisma.$transaction(async (transaction) => {
    for (const [name, label] of departments) {
      await transaction.department.upsert({
        where: { name },
        update: { label },
        create: { name, label },
      });
    }
    return transaction.department.findMany({ orderBy: { name: "asc" } });
  });
}

export async function createStaffDeadlineReminders(userId: string) {
  const now = new Date();
  const dueBy = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const stages = await prisma.productionStage.findMany({
    where: {
      assignedToId: userId,
      status: { not: "COMPLETED" },
      dueAt: { lte: dueBy },
    },
    include: { conversation: { select: { order: { select: { orderNumber: true } } } } },
  });

  for (const stage of stages) {
    const orderNumber = stage.conversation.order?.orderNumber ?? "Order";
    const message = `${orderNumber}: ${stage.stage.replace(/_/g, " ")} is due ${stage.dueAt?.toLocaleDateString() ?? "soon"}.`;
    const existing = await prisma.notification.findFirst({
      where: { userId, title: "Production task due soon", message, createdAt: { gte: dayStart } },
      select: { id: true },
    });
    if (!existing) {
      await prisma.notification.create({
        data: { userId, title: "Production task due soon", message, href: "/staff" },
      });
    }
  }
}
