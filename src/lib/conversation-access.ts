import { RoleName } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";

export async function canViewConversation(
  conversationId: string,
  userId: string,
  role: RoleName,
) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { id: true, customerId: true },
  });

  if (!conversation) return false;
  return canAccessAdmin(role) || conversation.customerId === userId;
}
