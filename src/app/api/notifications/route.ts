import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, title: true, message: true, href: true, read: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId: session.user.id, read: false } }),
  ]);
  return NextResponse.json({ notifications, unreadCount }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
