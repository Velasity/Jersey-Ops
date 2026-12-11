import { auth } from "@/auth";
import { notifyUser } from "@/lib/notifications";
import { getAccessibleOrder } from "@/lib/order-access";
import { getPaymentAmounts, getQuoteTotalMinor } from "@/lib/order-pricing";
import { ensureProductionStages, getProductionWorkflow } from "@/lib/production-workflow";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";
import { PaymentProofStatus, QuoteStatus, WorkflowPaymentAction, WorkflowPaymentKind } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ orderId: string; paymentId: string }> };
const reviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  const { orderId, paymentId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success || (parsed.data.action === "reject" && !parsed.data.note)) {
    return NextResponse.json({ error: "Choose approve or include a note explaining the rejection." }, { status: 400 });
  }

  const payment = await prisma.paymentSubmission.findFirst({
    where: { id: paymentId, orderId, status: PaymentProofStatus.PENDING },
    select: { id: true, kind: true, amountMinor: true, currency: true, transactionReference: true, fileName: true },
  });
  if (!payment) return NextResponse.json({ error: "This payment submission is not awaiting review." }, { status: 409 });

  if (parsed.data.action === "approve") {
    const quote = await prisma.quote.findFirst({
      where: { orderId, status: QuoteStatus.ACCEPTED },
      orderBy: { revision: "desc" },
      include: { items: true },
    });
    if (!quote) return NextResponse.json({ error: "The accepted quote is no longer available." }, { status: 409 });
    const amounts = getPaymentAmounts(getQuoteTotalMinor(quote));
    const expectedAmount = payment.kind === WorkflowPaymentKind.DEPOSIT ? amounts.depositMinor : amounts.balanceMinor;
    if (payment.amountMinor !== expectedAmount || payment.currency !== quote.currency) {
      return NextResponse.json({ error: "This submitted amount no longer matches the accepted quote." }, { status: 409 });
    }

    await ensureProductionStages(order.conversationId);
    const workflow = await getProductionWorkflow(order.conversationId);
    if (!workflow) return NextResponse.json({ error: "Order workflow not found." }, { status: 404 });
    const alreadyVerified = payment.kind === WorkflowPaymentKind.DEPOSIT
      ? workflow.depositVerified
      : workflow.balanceVerified;
    if (alreadyVerified) return NextResponse.json({ error: "This payment is already verified." }, { status: 409 });
    if (payment.kind === WorkflowPaymentKind.BALANCE && !workflow.depositVerified) {
      return NextResponse.json({ error: "Verify the 50% deposit before approving the balance." }, { status: 409 });
    }
  }

  const result = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.paymentSubmission.updateMany({
      where: { id: paymentId, orderId, status: PaymentProofStatus.PENDING },
      data: {
        status: parsed.data.action === "approve" ? PaymentProofStatus.APPROVED : PaymentProofStatus.REJECTED,
        adminNote: parsed.data.note || null,
        reviewedById: session.user.id,
        reviewedAt: new Date(),
      },
    });
    if (updated.count !== 1) return false;
    if (parsed.data.action === "approve") {
      await transaction.workflowPaymentEvent.create({
        data: {
          conversationId: order.conversationId,
          kind: payment.kind,
          action: WorkflowPaymentAction.VERIFIED,
          note: `Receipt approved${payment.transactionReference ? ` · ${payment.transactionReference}` : payment.fileName ? ` · ${payment.fileName}` : ""}${parsed.data.note ? ` · ${parsed.data.note}` : ""}`,
          actorId: session.user.id,
        },
      });
    }
    await notifyUser(transaction, order.customerId, {
      title: parsed.data.action === "approve" ? "Payment verified" : "Payment proof needs attention",
      message: parsed.data.action === "approve"
        ? `Your ${payment.kind.toLowerCase()} payment for ${order.orderNumber} was verified.`
        : `Your payment receipt for ${order.orderNumber} was not accepted: ${parsed.data.note}`,
      href: `/customer/messages/${order.conversationId}`,
    });
    await transaction.conversation.update({
      where: { id: order.conversationId },
      data: { updatedAt: new Date() },
    });
    return true;
  });
  if (!result) return NextResponse.json({ error: "This payment submission has already been reviewed." }, { status: 409 });
  return NextResponse.json({ status: parsed.data.action === "approve" ? PaymentProofStatus.APPROVED : PaymentProofStatus.REJECTED });
}
