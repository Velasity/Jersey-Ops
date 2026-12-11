import {
  MockupStatus,
  ProductionStageName,
  ProductionStatus,
  WorkflowPaymentAction,
  WorkflowPaymentKind,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { productionStageLabels } from "@/lib/production-labels";

export { productionStageLabels } from "@/lib/production-labels";

export const productionStageOrder: ProductionStageName[] = [
  ProductionStageName.MOCKUP,
  ProductionStageName.PRINTING,
  ProductionStageName.PRESSING,
  ProductionStageName.CUTTING,
  ProductionStageName.SEWING,
  ProductionStageName.QUALITY_CHECK,
  ProductionStageName.PACKAGING_DELIVERY,
];

export const productionStatusLabels: Record<ProductionStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  NEEDS_ATTENTION: "Needs Attention",
};

export async function ensureProductionStages(conversationId: string) {
  const stageCount = await prisma.productionStage.count({ where: { conversationId } });
  if (stageCount === productionStageOrder.length) return;

  await prisma.$transaction(async (transaction) => {
    for (const stage of productionStageOrder) {
      await transaction.productionStage.upsert({
        where: { conversationId_stage: { conversationId, stage } },
        update: {},
        create: { conversationId, stage },
      });
    }
  });
}

export async function getProductionWorkflow(conversationId: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      productionStages: { select: { stage: true, status: true, updatedAt: true } },
      mockups: {
        orderBy: { version: "desc" },
        take: 1,
        select: { status: true },
      },
      paymentEvents: {
        orderBy: { createdAt: "desc" },
        select: { kind: true, action: true, note: true, createdAt: true },
      },
      order: {
        select: {
          requiresQuote: true,
          quotes: {
            orderBy: { revision: "desc" },
            take: 1,
            select: { status: true },
          },
        },
      },
    },
  });

  if (!conversation) return null;

  const statusByKind = new Map<WorkflowPaymentKind, WorkflowPaymentAction>();
  for (const event of conversation.paymentEvents) {
    if (!statusByKind.has(event.kind)) {
      statusByKind.set(event.kind, event.action);
    }
  }

  const stagesByName = new Map(conversation.productionStages.map((stage) => [stage.stage, stage]));
  const depositVerified = statusByKind.get(WorkflowPaymentKind.DEPOSIT) === WorkflowPaymentAction.VERIFIED;
  const balanceVerified = statusByKind.get(WorkflowPaymentKind.BALANCE) === WorkflowPaymentAction.VERIFIED;
  const mockupApproved = conversation.mockups[0]?.status === MockupStatus.APPROVED;
  const quoteAccepted = !conversation.order?.requiresQuote ||
    conversation.order.quotes[0]?.status === "ACCEPTED";

  const stages = productionStageOrder.map((stageName, index) => {
    const stage = stagesByName.get(stageName);
    const previousStageCompleted =
      index === 0 || stagesByName.get(productionStageOrder[index - 1])?.status === ProductionStatus.COMPLETED;
    const printGateClear = mockupApproved && depositVerified && quoteAccepted;
    const balanceGateClear = stageName !== ProductionStageName.PACKAGING_DELIVERY || balanceVerified;
    const locked =
      !previousStageCompleted ||
      (stageName === ProductionStageName.PRINTING && !printGateClear) ||
      !balanceGateClear;

    return {
      name: stageName,
      label: productionStageLabels[stageName],
      status: stage?.status ?? ProductionStatus.PENDING,
      updatedAt: stage?.updatedAt.toISOString() ?? null,
      locked,
    };
  });

  return {
    conversationId,
    depositVerified,
    balanceVerified,
    mockupApproved,
    quoteAccepted,
    requiresQuote: conversation.order?.requiresQuote ?? false,
    stages,
  };
}
