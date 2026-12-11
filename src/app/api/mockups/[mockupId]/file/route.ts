import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readPrivateFile } from "@/lib/private-files";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ mockupId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { mockupId } = await params;
  const mockup = await prisma.mockupVersion.findUnique({
    where: { id: mockupId },
    select: {
      storageKey: true,
      fileName: true,
      mimeType: true,
      conversation: { select: { customerId: true } },
    },
  });
  if (!mockup || (mockup.conversation.customerId !== session.user.id &&
      !["ADMIN", "SUPER_ADMIN"].includes(session.user.role))) {
    return NextResponse.json({ error: "Mockup not found." }, { status: 404 });
  }

  const file = await readPrivateFile("mockups", mockup.storageKey);
  if (!file) return NextResponse.json({ error: "Mockup file is missing." }, { status: 404 });
  return new NextResponse(file, {
    headers: {
      "Content-Type": mockup.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(mockup.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
