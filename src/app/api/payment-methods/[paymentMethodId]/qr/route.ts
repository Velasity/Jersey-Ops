import { auth } from "@/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { readPrivateFile } from "@/lib/private-files";
import { prisma } from "@/lib/prisma";
import { RoleName } from "@prisma/client";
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

  const file = await readPrivateFile("payment-methods", method.qrStorageKey);
  if (!file) return NextResponse.json({ error: "Payment QR image is missing." }, { status: 404 });
  return new NextResponse(file, {
    headers: {
      "Content-Type": method.qrMimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(method.qrFileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
