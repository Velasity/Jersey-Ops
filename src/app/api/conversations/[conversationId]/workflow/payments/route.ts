import { auth } from "@/auth";
import { canViewConversation } from "@/lib/conversation-access";
import { canAccessAdmin } from "@/lib/permissions";
import { notifyUser } from "@/lib/notifications";
import { ensureProductionStages, getProductionWorkflow } from "@/lib/production-workflow";
import { prisma } from "@/lib/prisma";
import { ProductionStageName, ProductionStatus, WorkflowPaymentAction, WorkflowPaymentKind } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ conversationId: string }> };
const paymentSchema = z.object({
  kind: z.nativeEnum(WorkflowPaymentKind),
  action: z.nativeEnum(WorkflowPaymentAction),
  note: z.string().trim().min(4).max(500),
});

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  const { conversationId } = await params;
  if (!(await canViewConversation(conversationId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid payment action and verification note." }, { status: 400 });
  const conversationRecord = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { customerId: true, order: { select: { requiresQuote: true } } },
  });
  if (!conversationRecord) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (conversationRecord.order?.requiresQuote) {
    return NextResponse.json({ error: "Use the customer-submitted receipt review in the order payment ledger." }, { status: 409 });
  }

  await ensureProductionStages(conversationId);
  const workflow = await getProductionWorkflow(conversationId);
  if (!workflow) return NextResponse.json({ error: "Workflow not found." }, { status: 404 });
  const isDeposit = parsed.data.kind === WorkflowPaymentKind.DEPOSIT;
  const currentlyVerified = isDeposit ? workflow.depositVerified : workflow.balanceVerified;

  if (parsed.data.action === WorkflowPaymentAction.VERIFIED && currentlyVerified) {
    return NextResponse.json({ error: "This payment is already marked verified." }, { status: 409 });
  }
  if (parsed.data.action === WorkflowPaymentAction.VERIFIED && !isDeposit && !workflow.depositVerified) {
    return NextResponse.json({ error: "Verify the 50% deposit before verifying the remaining balance." }, { status: 409 });
  }
  if (parsed.data.action === WorkflowPaymentAction.REVOKED && !currentlyVerified) {
    return NextResponse.json({ error: "This payment is not currently marked verified." }, { status: 409 });
  }
  if (parsed.data.action === WorkflowPaymentAction.REVOKED && isDeposit && workflow.balanceVerified) {
    return NextResponse.json({ error: "Revoke the remaining-balance verification before revoking the deposit." }, { status: 409 });
  }
  const finalStage = workflow.stages.find((stage) => stage.name === ProductionStageName.PACKAGING_DELIVERY);
  if (parsed.data.action === WorkflowPaymentAction.REVOKED &&
      !isDeposit &&
      (finalStage?.status === ProductionStatus.IN_PROGRESS || finalStage?.status === ProductionStatus.COMPLETED)) {
    return NextResponse.json({ error: "The balance cannot be unverified after packaging or delivery has started." }, { status: 409 });
  }
  const printingStage = workflow.stages.find((stage) => stage.name === ProductionStageName.PRINTING);
  if (parsed.data.action === WorkflowPaymentAction.REVOKED &&
      isDeposit &&
      printingStage?.status !== ProductionStatus.PENDING) {
    return NextResponse.json({ error: "The deposit cannot be unverified after printing has started." }, { status: 409 });
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.workflowPaymentEvent.create({
      data: {
        conversationId,
        kind: parsed.data.kind,
        action: parsed.data.action,
        note: parsed.data.note,
        actorId: session.user.id,
      },
    });
    await transaction.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    await notifyUser(transaction, conversationRecord.customerId, {
      title: parsed.data.action === WorkflowPaymentAction.VERIFIED ? "Payment verified" : "Payment verification updated",
      message: `Your ${parsed.data.kind.toLowerCase()} payment was ${parsed.data.action === WorkflowPaymentAction.VERIFIED ? "verified" : "unverified"} by the admin.`,
      href: `/customer/messages/${conversationId}`,
    });
  });

  const updatedWorkflow = await getProductionWorkflow(conversationId);
  return NextResponse.json({ workflow: updatedWorkflow });
}
