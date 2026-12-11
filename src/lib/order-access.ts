import { RoleName } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";

export async function getAccessibleOrder(
  orderId: string,
  userId: string,
  role: RoleName,
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true, customerId: true, conversationId: true },
  });
  if (!order || (!canAccessAdmin(role) && order.customerId !== userId)) return null;
  return order;
}
