import { auth } from "@/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { RoleName } from "@prisma/client";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ paymentMethodId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role) && session.user.role !== RoleName.CUSTOMER) {
    return NextResponse.json({ error: "Customer or administrator access required." }, { status: 403 });
  }

  const { paymentMethodId } = await params;
  const method = await prisma.paymentMethod.findUnique({
    where: { id: paymentMethodId },
    select: { qrStorageKey: true, qrFileName: true, qrMimeType: true },
  });
  if (!method?.qrStorageKey || !method.qrFileName || !method.qrMimeType) {
    return NextResponse.json({ error: "Payment QR image not found." }, { status: 404 });
  }

  const file = await readFile(path.join(process.cwd(), "storage", "payment-methods", method.qrStorageKey));
  return new NextResponse(file, {
    headers: {
      "Content-Type": method.qrMimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(method.qrFileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
