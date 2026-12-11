import { auth } from "@/auth";
import { notifyAdmins } from "@/lib/notifications";
import { getAccessibleOrder } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { RoleName, QuoteStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ orderId: string; quoteId: string }> };
const reviewSchema = z.object({
  action: z.enum(["accept", "request_changes"]),
  note: z.string().trim().max(1000).optional(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== RoleName.CUSTOMER) {
    return NextResponse.json({ error: "Only the customer can review a quote." }, { status: 403 });
  }
  const { orderId, quoteId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success || (parsed.data.action === "request_changes" && !parsed.data.note)) {
    return NextResponse.json({ error: "Choose an action and include a note if requesting changes." }, { status: 400 });
  }
  const quote = await prisma.quote.findFirst({
    where: { id: quoteId, orderId, status: QuoteStatus.SENT },
    select: { id: true, revision: true },
  });
  if (!quote) return NextResponse.json({ error: "This quote is no longer awaiting review." }, { status: 409 });

  const accepted = parsed.data.action === "accept";
  const updated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.quote.updateMany({
      where: { id: quoteId, orderId, status: QuoteStatus.SENT },
      data: { status: accepted ? QuoteStatus.ACCEPTED : QuoteStatus.REJECTED, acceptedAt: accepted ? new Date() : null },
    });
    if (result.count !== 1) return false;
    await notifyAdmins(transaction, {
      title: accepted ? "Quote accepted" : "Quote changes requested",
      message: accepted
        ? `The customer accepted revision ${quote.revision} for ${order.orderNumber}.`
        : `The customer requested changes to revision ${quote.revision} for ${order.orderNumber}: ${parsed.data.note}`,
      href: `/admin/messages/${order.conversationId}`,
    });
    await transaction.conversation.update({
      where: { id: order.conversationId },
      data: { updatedAt: new Date() },
    });
    return true;
  });

  if (!updated) return NextResponse.json({ error: "This quote is no longer awaiting review." }, { status: 409 });
  return NextResponse.json({ status: accepted ? QuoteStatus.ACCEPTED : QuoteStatus.REJECTED });
}
