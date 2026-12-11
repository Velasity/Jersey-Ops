import { auth } from "@/auth";
import { canViewConversation } from "@/lib/conversation-access";
import { canAccessAdmin } from "@/lib/permissions";
import { notifyUser } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { MockupStatus } from "@prisma/client";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ conversationId: string }> };
const maxFileSize = 12 * 1024 * 1024;
const allowedTypes = new Map([
  ["image/png", { extension: "png", signature: (bytes: Uint8Array) =>
    bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value) }],
  ["image/jpeg", { extension: "jpg", signature: (bytes: Uint8Array) =>
    bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 }],
  ["application/pdf", { extension: "pdf", signature: (bytes: Uint8Array) =>
    bytes.length >= 5 && Buffer.from(bytes.subarray(0, 5)).toString("ascii") === "%PDF-" }],
]);

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });

  const { conversationId } = await params;
  if (!(await canViewConversation(conversationId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const formData = await request.formData();
  const file = formData.get("mockup");
  if (!(file instanceof File) || file.size === 0 || file.size > maxFileSize) {
    return NextResponse.json({ error: "Choose a mockup file no larger than 12 MB." }, { status: 400 });
  }
  const type = allowedTypes.get(file.type);
  if (!type) {
    return NextResponse.json({ error: "Mockups must be PNG, JPEG, or PDF files." }, { status: 400 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!type.signature(bytes)) {
    return NextResponse.json({ error: "The uploaded file does not match its declared file type." }, { status: 400 });
  }

  const latest = await prisma.mockupVersion.findFirst({
    where: { conversationId },
    orderBy: { version: "desc" },
    select: { status: true, version: true },
  });
  if (latest?.status === MockupStatus.APPROVED) {
    return NextResponse.json({ error: "The customer approved this mockup. It is locked for production." }, { status: 409 });
  }
  if (latest?.status === MockupStatus.PENDING_APPROVAL) {
    return NextResponse.json({ error: "Wait for the customer to review the current mockup." }, { status: 409 });
  }

  const storageKey = `${randomUUID()}.${type.extension}`;
  const storageDirectory = path.join(process.cwd(), "storage", "mockups");
  const storagePath = path.join(storageDirectory, storageKey);
  const fileName = path.basename(file.name).replace(/[^\w.-]/g, "_").slice(0, 150) || `mockup.${type.extension}`;
  await mkdir(storageDirectory, { recursive: true });
  await writeFile(storagePath, bytes, { flag: "wx" });

  try {
    const mockup = await prisma.$transaction(async (transaction) => {
      const conversation = await transaction.conversation.findUnique({
        where: { id: conversationId },
        select: { customerId: true, order: { select: { orderNumber: true } } },
      });
      const version = await transaction.mockupVersion.create({
        data: {
          conversationId,
          version: (latest?.version ?? 0) + 1,
          storageKey,
          fileName,
          mimeType: file.type,
          uploadedById: session.user.id,
          status: MockupStatus.PENDING_APPROVAL,
        },
      });
      await transaction.message.create({
        data: {
          conversationId,
          authorId: session.user.id,
          body: `Mockup version ${version.version} sent for approval.`,
          mockupVersionId: version.id,
        },
      });
      await transaction.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });
      if (conversation) {
        await notifyUser(transaction, conversation.customerId, {
          title: "Mockup ready for approval",
          message: `${conversation.order?.orderNumber ?? "Your order"} has a new jersey mockup to review.`,
          href: `/customer/messages/${conversationId}`,
        });
      }
      return version;
    });

    return NextResponse.json({
      mockup: {
        id: mockup.id,
        version: mockup.version,
        fileName: mockup.fileName,
        mimeType: mockup.mimeType,
        status: mockup.status,
        createdAt: mockup.createdAt,
      },
    }, { status: 201 });
  } catch (error) {
    await unlink(storagePath);
    throw error;
  }
}
