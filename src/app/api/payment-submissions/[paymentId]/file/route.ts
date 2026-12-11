import { auth } from "@/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ paymentId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { paymentId } = await params;
  const submission = await prisma.paymentSubmission.findUnique({
    where: { id: paymentId },
    select: {
      storageKey: true,
      fileName: true,
      mimeType: true,
      order: { select: { customerId: true } },
    },
  });
  if (!submission ||
      !submission.storageKey ||
      !submission.mimeType ||
      (!canAccessAdmin(session.user.role) && submission.order.customerId !== session.user.id) ||
      !["image/png", "image/jpeg", "application/pdf"].includes(submission.mimeType)) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }
  if (!/^[\da-f-]{36}\.(png|jpg|pdf)$/.test(submission.storageKey)) {
    return NextResponse.json({ error: "Receipt is unavailable." }, { status: 404 });
  }

  try {
    const bytes = await readFile(path.join(process.cwd(), "storage", "payment-proofs", submission.storageKey));
    const filename = (submission.fileName || "payment-receipt").replace(/["\\\r\n]/g, "_");
    return new Response(bytes, {
      headers: {
        "Content-Type": submission.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "Receipt file is missing." }, { status: 404 });
    }
    throw error;
  }
}
