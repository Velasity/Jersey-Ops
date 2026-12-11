import { auth } from "@/auth";
import { notifyAdmins } from "@/lib/notifications";
import { getAccessibleOrder } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";
import { QuoteStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ orderId: string }> };
const rosterSchema = z.array(z.object({
  playerName: z.string().trim().min(1).max(80),
  jerseyNumber: z.string().trim().min(1).max(6).regex(/^[A-Za-z0-9-]+$/).transform((value) => value.toUpperCase()),
  size: z.string().trim().min(1).max(20),
})).max(500);

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { orderId } = await params;
  if (!(await getAccessibleOrder(orderId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  const entries = await prisma.rosterEntry.findMany({
    where: { orderId },
    orderBy: [{ jerseyNumber: "asc" }, { playerName: "asc" }],
  });
  return NextResponse.json({ entries }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { orderId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = rosterSchema.safeParse(body?.entries);
  if (!parsed.success) return NextResponse.json({ error: "Provide up to 500 valid player entries." }, { status: 400 });

  const numbers = parsed.data.map((entry) => entry.jerseyNumber);
  if (new Set(numbers).size !== numbers.length) {
    return NextResponse.json({ error: "Each player must have a unique jersey number." }, { status: 400 });
  }
  if (!canAccessAdmin(session.user.role)) {
    const acceptedQuote = await prisma.quote.findFirst({
      where: { orderId, status: QuoteStatus.ACCEPTED },
      select: { id: true },
    });
    if (acceptedQuote) {
      return NextResponse.json({ error: "The roster is locked after quote approval. Contact the admin to make a change." }, { status: 409 });
    }
  }

  const entries = await prisma.$transaction(async (transaction) => {
    await transaction.rosterEntry.deleteMany({ where: { orderId } });
    if (parsed.data.length > 0) {
      await transaction.rosterEntry.createMany({
        data: parsed.data.map((entry) => ({ orderId, ...entry })),
      });
    }
    if (!canAccessAdmin(session.user.role)) {
      await notifyAdmins(transaction, {
        title: "Order roster updated",
        message: `The customer updated the player roster for ${order.orderNumber}.`,
        href: `/admin/messages/${order.conversationId}`,
      });
    }
    await transaction.conversation.update({
      where: { id: order.conversationId },
      data: { updatedAt: new Date() },
    });
    return transaction.rosterEntry.findMany({ where: { orderId }, orderBy: { jerseyNumber: "asc" } });
  });
  return NextResponse.json({ entries });
}
