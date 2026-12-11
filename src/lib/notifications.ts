import { Prisma, RoleName } from "@prisma/client";

type NotificationInput = {
  title: string;
  message: string;
  href: string;
};

export async function notifyUser(
  transaction: Prisma.TransactionClient,
  userId: string,
  notification: NotificationInput,
) {
  await transaction.notification.create({
    data: { userId, ...notification },
  });
}

export async function notifyAdmins(
  transaction: Prisma.TransactionClient,
  notification: NotificationInput,
  excludeUserId?: string,
) {
  const administrators = await transaction.user.findMany({
    where: {
      active: true,
      role: { in: [RoleName.ADMIN, RoleName.SUPER_ADMIN] },
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    },
    select: { id: true },
  });
  if (administrators.length === 0) return;

  await transaction.notification.createMany({
    data: administrators.map(({ id }) => ({ userId: id, ...notification })),
  });
}
