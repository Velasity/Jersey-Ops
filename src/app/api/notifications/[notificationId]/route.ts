import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ notificationId: string }> };

export async function PATCH(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { notificationId } = await params;
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId: session.user.id, read: false },
    data: { read: true },
  });
  if (result.count === 0) {
    const exists = await prisma.notification.findFirst({
      where: { id: notificationId, userId: session.user.id },
      select: { id: true },
    });
    if (!exists) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
  }
  return NextResponse.json({ read: true });
}
