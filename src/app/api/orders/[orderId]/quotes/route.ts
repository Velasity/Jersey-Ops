import { auth } from "@/auth";
import { notifyUser } from "@/lib/notifications";
import { getAccessibleOrder } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";
import { QuoteStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ orderId: string }> };

const lineSchema = z.object({
  description: z.string().trim().min(1).max(200),
  quantity: z.number().int().min(1).max(500),
  unitAmountMinor: z.number().int().min(0).max(100_000_000),
});

const quoteSchema = z.object({
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  note: z.string().trim().max(1000).optional(),
  items: z.array(lineSchema).min(1).max(30),
});

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  const { orderId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid currency, note, and at least one quote line." }, { status: 400 });
  }

  try {
    new Intl.NumberFormat("en-US", { style: "currency", currency: parsed.data.currency });
  } catch {
    return NextResponse.json({ error: "Enter a valid three-letter currency code, such as USD or PHP." }, { status: 400 });
  }
  const totalMinor = parsed.data.items.reduce(
    (total, item) => total + item.quantity * item.unitAmountMinor,
    0,
  );
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    return NextResponse.json({ error: "The quote total must be greater than zero and within the supported range." }, { status: 400 });
  }

  const orderState = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      conversation: {
        select: {
          paymentEvents: { where: { action: "VERIFIED" }, take: 1, select: { id: true } },
          productionStages: { where: { status: { not: "PENDING" } }, take: 1, select: { id: true } },
        },
      },
      paymentSubmissions: {
        where: { status: { in: ["PENDING", "APPROVED"] } },
        take: 1,
        select: { id: true },
      },
    },
  });
  if (orderState?.conversation.paymentEvents.length ||
      orderState?.conversation.productionStages.length ||
      orderState?.paymentSubmissions.length) {
    return NextResponse.json({ error: "A quote cannot be changed while a receipt is under review, after payment verification, or once production has started." }, { status: 409 });
  }

  const quote = await prisma.$transaction(async (transaction) => {
    const revision = await transaction.quote.count({ where: { orderId } }) + 1;
    await transaction.quote.updateMany({
      where: { orderId, status: { in: [QuoteStatus.SENT, QuoteStatus.ACCEPTED, QuoteStatus.REJECTED] } },
      data: { status: QuoteStatus.SUPERSEDED },
    });
    const created = await transaction.quote.create({
      data: {
        orderId,
        revision,
        currency: parsed.data.currency,
        note: parsed.data.note || null,
        createdById: session.user.id,
        items: { create: parsed.data.items },
      },
      include: { items: true },
    });
    await transaction.order.update({
      where: { id: orderId },
      data: { currency: parsed.data.currency, requiresQuote: true },
    });
    await notifyUser(transaction, order.customerId, {
      title: "Quote ready for review",
      message: `A quote for order ${order.orderNumber} is ready for your approval.`,
      href: `/customer/messages/${order.conversationId}`,
    });
    await transaction.conversation.update({
      where: { id: order.conversationId },
      data: { updatedAt: new Date() },
    });
    return created;
  });

  return NextResponse.json({ quote }, { status: 201 });
}
