import { auth } from "@/auth";
import { canViewConversation } from "@/lib/conversation-access";
import { notifyAdmins, notifyUser } from "@/lib/notifications";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ conversationId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { conversationId } = await params;
  if (!(await canViewConversation(conversationId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: { select: { id: true, name: true, role: true } },
      mockupVersion: {
        select: {
          id: true,
          version: true,
          fileName: true,
          mimeType: true,
          status: true,
          reviewNote: true,
          createdAt: true,
          reviewedAt: true,
        },
      },
    },
  });

  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}

const messageSchema = z.object({
  body: z.string().trim().min(1).max(3000),
});

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { conversationId } = await params;
  if (!(await canViewConversation(conversationId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Message must contain 1 to 3000 characters." }, { status: 400 });
  }

  const message = await prisma.$transaction(async (transaction) => {
    const conversation = await transaction.conversation.findUnique({
      where: { id: conversationId },
      select: { customerId: true, order: { select: { orderNumber: true } } },
    });
    const savedMessage = await transaction.message.create({
      data: {
        conversationId,
        authorId: session.user.id,
        body: parsed.data.body,
      },
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { id: true, name: true, role: true } },
      },
    });
    if (conversation) {
      if (canAccessAdmin(session.user.role)) {
        await notifyUser(transaction, conversation.customerId, {
          title: "New message from the design team",
          message: `${conversation.order?.orderNumber ?? "Your order"} has a new message.`,
          href: `/customer/messages/${conversationId}`,
        });
      } else {
        await notifyAdmins(transaction, {
          title: "New customer message",
          message: `A customer sent a new message for ${conversation.order?.orderNumber ?? "an order"}.`,
          href: `/admin/messages/${conversationId}`,
        });
      }
    }
    await transaction.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    return savedMessage;
  });

  return NextResponse.json({ message }, { status: 201 });
}
