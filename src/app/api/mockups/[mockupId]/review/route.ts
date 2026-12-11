import { auth } from "@/auth";
import { notifyAdmins } from "@/lib/notifications";
import { ensureProductionStages } from "@/lib/production-workflow";
import { prisma } from "@/lib/prisma";
import { MockupStatus, ProductionStageName, ProductionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type RouteContext = { params: Promise<{ mockupId: string }> };
const reviewSchema = z.object({
  action: z.enum(["approve", "request_revision"]),
  note: z.string().trim().max(500).optional(),
});

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "CUSTOMER") return NextResponse.json({ error: "Only the customer can review this mockup." }, { status: 403 });

  const { mockupId } = await params;
  const mockup = await prisma.mockupVersion.findUnique({
    where: { id: mockupId },
    select: { id: true, version: true, status: true, conversation: { select: { customerId: true, id: true } } },
  });
  if (!mockup || mockup.conversation.customerId !== session.user.id) {
    return NextResponse.json({ error: "Mockup not found." }, { status: 404 });
  }
  await ensureProductionStages(mockup.conversation.id);
  if (mockup.status !== MockupStatus.PENDING_APPROVAL) {
    return NextResponse.json({ error: "This mockup has already been reviewed." }, { status: 409 });
  }

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid mockup review." }, { status: 400 });
  if (parsed.data.action === "request_revision" && !parsed.data.note) {
    return NextResponse.json({ error: "Please describe the changes you need." }, { status: 400 });
  }

  const approved = parsed.data.action === "approve";
  const note = parsed.data.note || null;
  const reviewed = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.mockupVersion.updateMany({
      where: { id: mockupId, status: MockupStatus.PENDING_APPROVAL },
      data: {
        status: approved ? MockupStatus.APPROVED : MockupStatus.REVISION_REQUESTED,
        reviewedById: session.user.id,
        reviewedAt: new Date(),
        reviewNote: note,
      },
    });
    if (updated.count !== 1) return false;

    await transaction.message.create({
      data: {
        conversationId: mockup.conversation.id,
        authorId: session.user.id,
        body: approved
          ? `Mockup version ${mockup.version} approved.`
          : `Revision requested for mockup version ${mockup.version}: ${note}`,
      },
    });
    await notifyAdmins(transaction, {
      title: approved ? "Mockup approved" : "Mockup revision requested",
      message: approved
        ? `The customer approved mockup version ${mockup.version}.`
        : `The customer requested changes to mockup version ${mockup.version}: ${note}`,
      href: `/admin/messages/${mockup.conversation.id}`,
    });
    if (approved) {
      const mockupStage = await transaction.productionStage.findUnique({
        where: {
          conversationId_stage: {
            conversationId: mockup.conversation.id,
            stage: ProductionStageName.MOCKUP,
          },
        },
      });
      if (mockupStage && mockupStage.status !== ProductionStatus.COMPLETED) {
        await transaction.productionStage.update({
          where: { id: mockupStage.id },
          data: { status: ProductionStatus.COMPLETED, updatedById: session.user.id },
        });
        await transaction.productionUpdate.create({
          data: {
            conversationId: mockup.conversation.id,
            stage: ProductionStageName.MOCKUP,
            fromStatus: mockupStage.status,
            toStatus: ProductionStatus.COMPLETED,
            actorId: session.user.id,
          },
        });
      }
    }
    await transaction.conversation.update({
      where: { id: mockup.conversation.id },
      data: { updatedAt: new Date() },
    });
    return true;
  });
  if (!reviewed) {
    return NextResponse.json({ error: "This mockup has already been reviewed." }, { status: 409 });
  }

  return NextResponse.json({
    status: approved ? MockupStatus.APPROVED : MockupStatus.REVISION_REQUESTED,
  });
}
