import { auth } from "@/auth";
import { notifyAdmins, notifyUser } from "@/lib/notifications";
import { getAccessibleOrder } from "@/lib/order-access";
import { getProductionWorkflow } from "@/lib/production-workflow";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";
import { FulfillmentMethod, FulfillmentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ orderId: string }> };
const customerRequestSchema = z.object({
  method: z.nativeEnum(FulfillmentMethod),
  address: z.string().trim().max(500).optional(),
  requestedAt: z.string().optional(),
  note: z.string().trim().max(1000).optional(),
});
const adminUpdateSchema = z.object({
  status: z.nativeEnum(FulfillmentStatus).refine((status) => status !== FulfillmentStatus.NOT_SCHEDULED),
  requestedAt: z.string().optional(),
  trackingNumber: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
});

function parseRequestedAt(value: string | undefined) {
  if (!value) return null;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00.000Z` : value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role) && session.user.role !== "CUSTOMER") {
    return NextResponse.json({ error: "Customer or administrator access required." }, { status: 403 });
  }
  const { orderId } = await params;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      customerId: true,
      fulfillmentMethod: true,
      fulfillmentStatus: true,
      deliveryAddress: true,
      fulfillmentNote: true,
      requestedFulfillmentAt: true,
      trackingNumber: true,
    },
  });
  if (!order || (!canAccessAdmin(session.user.role) && order.customerId !== session.user.id)) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  return NextResponse.json({
    fulfillment: {
      method: order.fulfillmentMethod,
      status: order.fulfillmentStatus,
      address: order.deliveryAddress,
      note: order.fulfillmentNote,
      requestedAt: order.requestedFulfillmentAt?.toISOString() ?? null,
      trackingNumber: order.trackingNumber,
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "CUSTOMER") return NextResponse.json({ error: "Only the customer can request fulfillment." }, { status: 403 });
  const { orderId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = customerRequestSchema.safeParse(body);
  if (!parsed.success || (parsed.data.method === FulfillmentMethod.DELIVERY && !parsed.data.address)) {
    return NextResponse.json({ error: "Choose pickup or provide a delivery address." }, { status: 400 });
  }
  const requestedAt = parseRequestedAt(parsed.data.requestedAt);
  if (requestedAt === undefined) return NextResponse.json({ error: "Choose a valid requested date." }, { status: 400 });
  const current = await prisma.order.findUnique({
    where: { id: orderId },
    select: { fulfillmentStatus: true },
  });
  if (!current || current.fulfillmentStatus !== FulfillmentStatus.NOT_SCHEDULED) {
    return NextResponse.json({ error: "Fulfillment is already scheduled. Contact the admin to make a change." }, { status: 409 });
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.order.update({
      where: { id: orderId },
      data: {
        fulfillmentMethod: parsed.data.method,
        deliveryAddress: parsed.data.method === FulfillmentMethod.DELIVERY ? parsed.data.address : null,
        fulfillmentNote: parsed.data.note || null,
        requestedFulfillmentAt: requestedAt,
      },
    });
    await notifyAdmins(transaction, {
      title: "Fulfillment requested",
      message: `The customer requested ${parsed.data.method.toLowerCase()} for ${order.orderNumber}.`,
      href: `/admin/messages/${order.conversationId}`,
    });
    await transaction.conversation.update({ where: { id: order.conversationId }, data: { updatedAt: new Date() } });
  });
  return NextResponse.json({ status: FulfillmentStatus.NOT_SCHEDULED });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { orderId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = adminUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid fulfillment status and details." }, { status: 400 });
  const requestedAt = parseRequestedAt(parsed.data.requestedAt);
  if (requestedAt === undefined) return NextResponse.json({ error: "Choose a valid requested date." }, { status: 400 });

  const current = await prisma.order.findUnique({
    where: { id: orderId },
    select: { fulfillmentMethod: true, fulfillmentStatus: true },
  });
  if (!current?.fulfillmentMethod) return NextResponse.json({ error: "The customer must request pickup or delivery first." }, { status: 409 });
  const validNextStatuses: Record<FulfillmentStatus, FulfillmentStatus[]> = {
    NOT_SCHEDULED: [FulfillmentStatus.SCHEDULED],
    SCHEDULED: [FulfillmentStatus.READY],
    READY: current.fulfillmentMethod === FulfillmentMethod.DELIVERY
      ? [FulfillmentStatus.IN_TRANSIT]
      : [FulfillmentStatus.COMPLETED],
    IN_TRANSIT: [FulfillmentStatus.COMPLETED],
    COMPLETED: [],
  };
  if (!validNextStatuses[current.fulfillmentStatus].includes(parsed.data.status)) {
    return NextResponse.json({ error: "That fulfillment status transition is not allowed." }, { status: 409 });
  }
  const workflow = await getProductionWorkflow(order.conversationId);
  if (!workflow?.balanceVerified) {
    return NextResponse.json({ error: "Verify the remaining balance before scheduling pickup or delivery." }, { status: 409 });
  }
  if (parsed.data.status === FulfillmentStatus.IN_TRANSIT &&
      current.fulfillmentMethod === FulfillmentMethod.DELIVERY &&
      !parsed.data.trackingNumber) {
    return NextResponse.json({ error: "Add a tracking number before marking a delivery in transit." }, { status: 400 });
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.order.update({
      where: { id: orderId },
      data: {
        fulfillmentStatus: parsed.data.status,
        ...(requestedAt !== null ? { requestedFulfillmentAt: requestedAt } : {}),
        trackingNumber: parsed.data.trackingNumber || null,
        ...(parsed.data.note !== undefined ? { fulfillmentNote: parsed.data.note || null } : {}),
      },
    });
    await notifyUser(transaction, order.customerId, {
      title: "Fulfillment status updated",
      message: `Your ${current.fulfillmentMethod?.toLowerCase()} order ${order.orderNumber} is now ${parsed.data.status.toLowerCase().replace(/_/g, " ")}.`,
      href: `/customer/messages/${order.conversationId}`,
    });
    await transaction.conversation.update({ where: { id: order.conversationId }, data: { updatedAt: new Date() } });
  });
  return NextResponse.json({ status: parsed.data.status });
}
