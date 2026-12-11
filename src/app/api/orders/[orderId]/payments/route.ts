import { auth } from "@/auth";
import { notifyAdmins } from "@/lib/notifications";
import { getAccessibleOrder } from "@/lib/order-access";
import { getPaymentAmounts, getQuoteTotalMinor } from "@/lib/order-pricing";
import { prisma } from "@/lib/prisma";
import { canAccessAdmin } from "@/lib/permissions";
import { PaymentProofStatus, QuoteStatus, WorkflowPaymentAction, WorkflowPaymentKind } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ orderId: string }> };
const maxProofSize = 8 * 1024 * 1024;
const allowedProofTypes = new Map([
  ["image/png", { extension: "png", signature: (bytes: Uint8Array) =>
    bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value) }],
  ["image/jpeg", { extension: "jpg", signature: (bytes: Uint8Array) =>
    bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 }],
  ["application/pdf", { extension: "pdf", signature: (bytes: Uint8Array) =>
    bytes.length >= 5 && Buffer.from(bytes.subarray(0, 5)).toString("ascii") === "%PDF-" }],
]);

function paymentView(payment: {
  id: string;
  kind: WorkflowPaymentKind;
  amountMinor: number;
  currency: string;
  paymentMethodLabel: string | null;
  transactionReference: string | null;
  note: string | null;
  fileName: string | null;
  status: PaymentProofStatus;
  adminNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  submittedBy: { name: string };
}) {
  return {
    id: payment.id,
    kind: payment.kind,
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    paymentMethodLabel: payment.paymentMethodLabel,
    transactionReference: payment.transactionReference,
    note: payment.note,
    fileName: payment.fileName,
    status: payment.status,
    adminNote: payment.adminNote,
    createdAt: payment.createdAt.toISOString(),
    reviewedAt: payment.reviewedAt?.toISOString() ?? null,
    submitterName: payment.submittedBy.name,
    reviewUrl: `/api/payment-submissions/${payment.id}/file`,
  };
}

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!canAccessAdmin(session.user.role) && session.user.role !== "CUSTOMER") {
    return NextResponse.json({ error: "Customer or administrator access required." }, { status: 403 });
  }
  const { orderId } = await params;
  if (!(await getAccessibleOrder(orderId, session.user.id, session.user.role))) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  const payments = await prisma.paymentSubmission.findMany({
    where: { orderId },
    orderBy: { createdAt: "desc" },
    include: { submittedBy: { select: { name: true } } },
  });
  return NextResponse.json({ payments: payments.map(paymentView) }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.user.role !== "CUSTOMER") {
    return NextResponse.json({ error: "Only the customer can submit payment proof." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxProofSize + 128 * 1024) {
    return NextResponse.json({ error: "The receipt must be no larger than 8 MB." }, { status: 413 });
  }
  const { orderId } = await params;
  const order = await getAccessibleOrder(orderId, session.user.id, session.user.role);
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const formData = await request.formData();
  const kind = formData.get("kind");
  if (kind !== WorkflowPaymentKind.DEPOSIT && kind !== WorkflowPaymentKind.BALANCE) {
    return NextResponse.json({ error: "Choose a deposit or balance payment." }, { status: 400 });
  }
  const paymentMethodId = formData.get("paymentMethodId");
  const transactionReference = formData.get("transactionReference");
  const note = formData.get("note");
  if (typeof paymentMethodId !== "string" ||
      (transactionReference !== null && typeof transactionReference !== "string") ||
      (note !== null && typeof note !== "string")) {
    return NextResponse.json({ error: "Provide valid payment details." }, { status: 400 });
  }
  const file = formData.get("receipt");
  if (!(file instanceof File) || file.size === 0 || file.size > maxProofSize) {
    return NextResponse.json({ error: "Attach a receipt as PNG, JPEG, or PDF up to 8 MB." }, { status: 400 });
  }

  const paymentMethod = await prisma.paymentMethod.findUnique({
    where: { id: paymentMethodId },
    select: { provider: true, accountName: true },
  });
  if (!paymentMethod) return NextResponse.json({ error: "That payment method is no longer available." }, { status: 409 });

  const quote = await prisma.quote.findFirst({
    where: { orderId, status: QuoteStatus.ACCEPTED },
    orderBy: { revision: "desc" },
    include: { items: true },
  });
  if (!quote) return NextResponse.json({ error: "Approve the current quote before submitting payment." }, { status: 409 });

  const workflow = await prisma.workflowPaymentEvent.findMany({
    where: { conversationId: order.conversationId },
    orderBy: { createdAt: "desc" },
    select: { kind: true, action: true },
  });
  const latestAction = new Map<WorkflowPaymentKind, WorkflowPaymentAction>();
  for (const event of workflow) if (!latestAction.has(event.kind)) latestAction.set(event.kind, event.action);
  if (kind === WorkflowPaymentKind.BALANCE && latestAction.get(WorkflowPaymentKind.DEPOSIT) !== WorkflowPaymentAction.VERIFIED) {
    return NextResponse.json({ error: "The 50% deposit must be verified before paying the balance." }, { status: 409 });
  }
  if (latestAction.get(kind) === WorkflowPaymentAction.VERIFIED) {
    return NextResponse.json({ error: "This payment is already verified." }, { status: 409 });
  }
  const existingPending = await prisma.paymentSubmission.findFirst({
    where: { orderId, kind, status: PaymentProofStatus.PENDING },
    select: { id: true },
  });
  if (existingPending) return NextResponse.json({ error: "A payment receipt is already waiting for review." }, { status: 409 });

  const totalMinor = getQuoteTotalMinor(quote);
  const amounts = getPaymentAmounts(totalMinor);
  const amountMinor = kind === WorkflowPaymentKind.DEPOSIT ? amounts.depositMinor : amounts.balanceMinor;
  const proofType = allowedProofTypes.get(file.type);
  if (!proofType) return NextResponse.json({ error: "Receipts must be PNG, JPEG, or PDF files." }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!proofType.signature(bytes)) {
    return NextResponse.json({ error: "The uploaded receipt does not match its declared file type." }, { status: 400 });
  }
  const storageKey = `${randomUUID()}.${proofType.extension}`;
  const fileName = path.basename(file.name).replace(/[^\w.-]/g, "_").slice(0, 150) || `payment-receipt.${proofType.extension}`;
  const storageDirectory = path.join(process.cwd(), "storage", "payment-proofs");
  await mkdir(storageDirectory, { recursive: true });
  await writeFile(path.join(storageDirectory, storageKey), bytes, { flag: "wx" });

  try {
    const payment = await prisma.$transaction(async (transaction) => {
      const created = await transaction.paymentSubmission.create({
        data: {
          orderId,
          kind,
          amountMinor,
          currency: quote.currency,
          paymentMethodLabel: `${paymentMethod.provider}${paymentMethod.accountName ? ` · ${paymentMethod.accountName}` : ""}`,
          transactionReference: typeof transactionReference === "string" ? transactionReference.trim().slice(0, 200) || null : null,
          note: typeof note === "string" ? note.trim().slice(0, 1000) || null : null,
          storageKey,
          fileName,
          mimeType: file.type,
          submittedById: session.user.id,
        },
        include: { submittedBy: { select: { name: true } } },
      });
      await notifyAdmins(transaction, {
        title: "Payment proof submitted",
        message: `The customer submitted a ${kind === WorkflowPaymentKind.DEPOSIT ? "deposit" : "balance"} receipt for ${order.orderNumber}.`,
        href: `/admin/messages/${order.conversationId}`,
      });
      await transaction.conversation.update({
        where: { id: order.conversationId },
        data: { updatedAt: new Date() },
      });
      return created;
    });
    return NextResponse.json({ payment: paymentView(payment) }, { status: 201 });
  } catch (error) {
    try {
      await unlink(path.join(storageDirectory, storageKey));
    } catch (cleanupError) {
      console.error("Failed to remove an unreferenced payment receipt.", cleanupError);
    }
    throw error;
  }
}
