import { randomUUID } from "node:crypto";
import { ProductionStageName } from "@prisma/client";
import { notifyAdmins } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { productionStageOrder } from "@/lib/production-workflow";

export async function createOrderForCustomer(customerId: string, customerName: string) {
  const orderNumber = `JO-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  return prisma.$transaction(async (transaction) => {
    const conversation = await transaction.conversation.create({
      data: { customerId },
      select: { id: true },
    });
    const order = await transaction.order.create({
      data: {
        orderNumber,
        customerId,
        conversationId: conversation.id,
      },
      select: { id: true, orderNumber: true },
    });
    await transaction.productionStage.createMany({
      data: productionStageOrder.map((stage: ProductionStageName) => ({
        conversationId: conversation.id,
        stage,
      })),
    });
    await notifyAdmins(transaction, {
      title: "New order request",
      message: `${customerName} started order ${order.orderNumber}.`,
      href: `/admin/messages/${conversation.id}`,
    });
    return { ...order, conversationId: conversation.id };
  });
}
