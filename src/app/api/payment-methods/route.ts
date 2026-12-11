import { auth } from "@/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { paymentProviders, toPaymentMethodView } from "@/lib/payment-methods";
import { prisma } from "@/lib/prisma";
import { RoleName } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const maxQrSize = 5 * 1024 * 1024;
const allowedQrTypes = new Map([
  ["image/png", {
    extension: "png",
    signature: (bytes: Uint8Array) =>
      bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value),
  }],
  ["image/jpeg", {
    extension: "jpg",
    signature: (bytes: Uint8Array) => bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
  }],
]);

const methodSchema = z.object({
  provider: z.enum(paymentProviders),
  accountName: z.string().trim().max(100),
  paymentUrl: z.string().trim().max(2048).refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
    } catch {
      return false;
    }
  }),
});

function getFormString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role) && session.user.role !== RoleName.CUSTOMER) {
    return NextResponse.json({ error: "Customer or administrator access required." }, { status: 403 });
  }

  const methods = await prisma.paymentMethod.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({ paymentMethods: methods.map(toPaymentMethodView) }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role)) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxQrSize + 128 * 1024) {
    return NextResponse.json({ error: "The QR image must be no larger than 5 MB." }, { status: 413 });
  }

  const formData = await request.formData();
  const parsed = methodSchema.safeParse({
    provider: getFormString(formData, "provider"),
    accountName: getFormString(formData, "accountName"),
    paymentUrl: getFormString(formData, "paymentUrl"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a supported provider and provide a valid HTTPS payment link." }, { status: 400 });
  }

  const fileValue = formData.get("qr");
  if (typeof fileValue === "string" && fileValue) {
    return NextResponse.json({ error: "Choose a PNG or JPEG QR image." }, { status: 400 });
  }
  const file = fileValue instanceof File && fileValue.size > 0 ? fileValue : null;
  if (fileValue instanceof File && fileValue.size > maxQrSize) {
    return NextResponse.json({ error: "The QR image must be no larger than 5 MB." }, { status: 400 });
  }

  if (!parsed.data.paymentUrl && !file) {
    return NextResponse.json({ error: "Add a payment link, a QR image, or both." }, { status: 400 });
  }

  let qrStorageKey: string | null = null;
  let qrFileName: string | null = null;
  let qrMimeType: string | null = null;
  let qrBytes: Uint8Array | null = null;

  if (file) {
    const qrType = allowedQrTypes.get(file.type);
    if (!qrType) {
      return NextResponse.json({ error: "QR images must be PNG or JPEG files." }, { status: 400 });
    }
    qrBytes = new Uint8Array(await file.arrayBuffer());
    if (!qrType.signature(qrBytes)) {
      return NextResponse.json({ error: "The uploaded file does not match its declared image type." }, { status: 400 });
    }
    qrStorageKey = `${randomUUID()}.${qrType.extension}`;
    qrFileName = path.basename(file.name).replace(/[^\w.-]/g, "_").slice(0, 150) || `payment-qr.${qrType.extension}`;
    qrMimeType = file.type;
  }

  if (qrStorageKey && qrBytes) {
    const storageDirectory = path.join(process.cwd(), "storage", "payment-methods");
    await mkdir(storageDirectory, { recursive: true });
    await writeFile(path.join(storageDirectory, qrStorageKey), qrBytes, { flag: "wx" });
  }

  try {
    const method = await prisma.paymentMethod.create({
      data: {
        provider: parsed.data.provider,
        accountName: parsed.data.accountName || null,
        paymentUrl: parsed.data.paymentUrl || null,
        qrStorageKey,
        qrFileName,
        qrMimeType,
      },
    });
    return NextResponse.json({ paymentMethod: toPaymentMethodView(method) }, { status: 201 });
  } catch (error) {
    if (qrStorageKey) {
      try {
        await unlink(path.join(process.cwd(), "storage", "payment-methods", qrStorageKey));
      } catch (cleanupError) {
        console.error("Failed to remove an unreferenced payment QR image.", cleanupError);
      }
    }
    throw error;
  }
}
