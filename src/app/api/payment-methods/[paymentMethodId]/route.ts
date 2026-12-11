import { auth } from "@/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ paymentMethodId: string }> };

export async function DELETE(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const { paymentMethodId } = await params;
  const method = await prisma.paymentMethod.findUnique({
    where: { id: paymentMethodId },
    select: { id: true, qrStorageKey: true },
  });
  if (!method) return NextResponse.json({ error: "Payment method not found." }, { status: 404 });

  await prisma.paymentMethod.delete({ where: { id: method.id } });
  if (method.qrStorageKey) {
    try {
      await unlink(path.join(process.cwd(), "storage", "payment-methods", method.qrStorageKey));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
        console.error("Payment method was deleted, but its QR image could not be removed.", error);
        return NextResponse.json({
          error: "The payment method was removed, but its QR image could not be cleaned up.",
        }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ deleted: true });
}
