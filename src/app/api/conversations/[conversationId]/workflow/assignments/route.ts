import { auth } from "@/auth";
import { notifyUser } from "@/lib/notifications";
import { departmentByStage } from "@/lib/production-labels";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ProductionStageName, RoleName } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ conversationId: string }> };
const assignmentSchema = z.object({
  stage: z.nativeEnum(ProductionStageName),
  assignedToId: z.string().nullable(),
  dueAt: z.string().nullable(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { conversationId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = assignmentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid stage assignment and due date." }, { status: 400 });

  const dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) return NextResponse.json({ error: "Choose a valid due date." }, { status: 400 });
  const [conversation, stage] = await Promise.all([
    prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { customerId: true, order: { select: { orderNumber: true } } },
    }),
    prisma.productionStage.findUnique({
      where: { conversationId_stage: { conversationId, stage: parsed.data.stage } },
      select: { assignedToId: true, dueAt: true },
    }),
  ]);
  if (!conversation || !stage) return NextResponse.json({ error: "Workflow stage not found." }, { status: 404 });

  if (parsed.data.assignedToId) {
    const staff = await prisma.user.findUnique({
      where: { id: parsed.data.assignedToId },
      include: { staff: { include: { department: true } } },
    });
    if (!staff || !staff.active || staff.role !== RoleName.STAFF ||
        staff.staff?.department.name !== departmentByStage[parsed.data.stage]) {
      return NextResponse.json({ error: "Choose an active staff member from the stage's department." }, { status: 400 });
    }
  }

  const dueChanged = (stage.dueAt?.getTime() ?? null) !== (dueAt?.getTime() ?? null);
  await prisma.$transaction(async (transaction) => {
    await transaction.productionStage.update({
      where: { conversationId_stage: { conversationId, stage: parsed.data.stage } },
      data: { assignedToId: parsed.data.assignedToId, dueAt },
    });
    if (parsed.data.assignedToId && parsed.data.assignedToId !== stage.assignedToId) {
      await notifyUser(transaction, parsed.data.assignedToId, {
        title: "Production stage assigned",
        message: `${conversation.order?.orderNumber ?? "An order"}: ${parsed.data.stage.replace(/_/g, " ")}${dueAt ? ` is due ${dueAt.toLocaleDateString()}` : ""}.`,
        href: "/staff",
      });
    } else if (parsed.data.assignedToId && dueChanged) {
      await notifyUser(transaction, parsed.data.assignedToId, {
        title: "Production due date updated",
        message: `${conversation.order?.orderNumber ?? "An order"}: ${parsed.data.stage.replace(/_/g, " ")}${dueAt ? ` is due ${dueAt.toLocaleDateString()}` : " no longer has a due date"}.`,
        href: "/staff",
      });
    }
    if (dueChanged && dueAt) {
      await notifyUser(transaction, conversation.customerId, {
        title: "Order timeline updated",
        message: `${conversation.order?.orderNumber ?? "Your order"} has a ${parsed.data.stage.replace(/_/g, " ").toLowerCase()} target date of ${dueAt.toLocaleDateString()}.`,
        href: `/customer/messages/${conversationId}`,
      });
    }
    await transaction.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  });
  return NextResponse.json({ assignedToId: parsed.data.assignedToId, dueAt: dueAt?.toISOString() ?? null });
}
