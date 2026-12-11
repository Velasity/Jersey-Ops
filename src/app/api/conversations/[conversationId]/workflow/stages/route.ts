import { auth } from "@/auth";
import { canViewConversation } from "@/lib/conversation-access";
import { canAccessAdmin } from "@/lib/permissions";
import { notifyUser } from "@/lib/notifications";
import { ensureProductionStages, getProductionWorkflow } from "@/lib/production-workflow";
import { prisma } from "@/lib/prisma";
import { ProductionStageName, ProductionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ conversationId: string }> };
const stageSchema = z.object({
  stage: z.nativeEnum(ProductionStageName),
  status: z.nativeEnum(ProductionStatus),
});

const transitions: Record<ProductionStatus, ProductionStatus[]> = {
  PENDING: [ProductionStatus.IN_PROGRESS, ProductionStatus.COMPLETED, ProductionStatus.ON_HOLD, ProductionStatus.NEEDS_ATTENTION],
  IN_PROGRESS: [ProductionStatus.COMPLETED, ProductionStatus.ON_HOLD, ProductionStatus.NEEDS_ATTENTION],
  COMPLETED: [],
  ON_HOLD: [ProductionStatus.IN_PROGRESS, ProductionStatus.COMPLETED, ProductionStatus.NEEDS_ATTENTION],
  NEEDS_ATTENTION: [ProductionStatus.IN_PROGRESS, ProductionStatus.COMPLETED, ProductionStatus.ON_HOLD],
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const isAdmin = canAccessAdmin(session.user.role);
  if (!isAdmin && session.user.role !== "STAFF") return NextResponse.json({ error: "Production staff access required." }, { status: 403 });

  const { conversationId } = await params;
  if (isAdmin && !(await canViewConversation(conversationId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const parsed = stageSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid workflow stage update." }, { status: 400 });
  if (!isAdmin) {
    const assignedStage = await prisma.productionStage.findUnique({
      where: { conversationId_stage: { conversationId, stage: parsed.data.stage } },
      select: { assignedToId: true },
    });
    if (assignedStage?.assignedToId !== session.user.id) {
      return NextResponse.json({ error: "You can only update stages assigned to you." }, { status: 403 });
    }
  }

  await ensureProductionStages(conversationId);
  const workflow = await getProductionWorkflow(conversationId);
  const current = workflow?.stages.find((stage) => stage.name === parsed.data.stage);
  if (!current || !workflow) return NextResponse.json({ error: "Workflow stage not found." }, { status: 404 });
  if (current.status === parsed.data.status) return NextResponse.json({ workflow });
  if (!transitions[current.status].includes(parsed.data.status)) {
    return NextResponse.json({ error: "That workflow status transition is not allowed." }, { status: 409 });
  }
  if (current.locked) {
    return NextResponse.json({ error: "Complete the previous stage and satisfy its payment/design gates first." }, { status: 409 });
  }
  if (parsed.data.stage === ProductionStageName.MOCKUP &&
      parsed.data.status === ProductionStatus.COMPLETED &&
      !workflow.mockupApproved) {
    return NextResponse.json({ error: "The customer must approve a mockup before this stage can be completed." }, { status: 409 });
  }
  const stageStarting = parsed.data.status === ProductionStatus.IN_PROGRESS ||
    parsed.data.status === ProductionStatus.COMPLETED;
  if (parsed.data.stage === ProductionStageName.PRINTING &&
      stageStarting &&
      (!workflow.mockupApproved || !workflow.depositVerified || !workflow.quoteAccepted)) {
    return NextResponse.json({ error: "Printing requires an approved quote, an approved mockup, and a verified 50% deposit." }, { status: 409 });
  }
  if (parsed.data.stage === ProductionStageName.PACKAGING_DELIVERY &&
      stageStarting &&
      !workflow.balanceVerified) {
    return NextResponse.json({ error: "Verify the remaining balance before packaging or delivery." }, { status: 409 });
  }

  const stage = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.productionStage.updateMany({
      where: {
        conversationId,
        stage: parsed.data.stage,
        status: current.status,
        ...(isAdmin ? {} : { assignedToId: session.user.id }),
      },
      data: { status: parsed.data.status, updatedById: session.user.id },
    });
    if (updated.count !== 1) return null;
    await transaction.productionUpdate.create({
      data: {
        conversationId,
        stage: parsed.data.stage,
        fromStatus: current.status,
        toStatus: parsed.data.status,
        actorId: session.user.id,
      },
    });
    const conversation = await transaction.conversation.findUnique({
      where: { id: conversationId },
      select: { customerId: true, order: { select: { orderNumber: true } } },
    });
    if (conversation) {
      await notifyUser(transaction, conversation.customerId, {
        title: "Production status updated",
        message: `${conversation.order?.orderNumber ?? "Your order"}: ${parsed.data.stage.replace(/_/g, " ")} is now ${parsed.data.status.replace(/_/g, " ").toLowerCase()}.`,
        href: `/customer/messages/${conversationId}`,
      });
    }
    await transaction.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    return transaction.productionStage.findUnique({
      where: { conversationId_stage: { conversationId, stage: parsed.data.stage } },
      select: { stage: true, status: true },
    });
  });

  if (!stage) return NextResponse.json({ error: "This stage changed or was reassigned. Refresh and try again." }, { status: 409 });
  return NextResponse.json({ stage: { name: stage.stage, status: stage.status } });
}
