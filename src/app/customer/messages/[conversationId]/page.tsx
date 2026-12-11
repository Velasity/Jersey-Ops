import { auth } from "@/auth";
import { CustomerQuotePanel } from "@/components/customer-quote-panel";
import { DesignChat, type ChatMessage } from "@/components/design-chat";
import { LogoutButton } from "@/components/logout-button";
import { PaymentLedger } from "@/components/payment-ledger";
import { FulfillmentPanel } from "@/components/fulfillment-panel";
import { ProductionWorkflowPanel } from "@/components/production-workflow-panel";
import { RosterManager } from "@/components/roster-manager";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notification-center";
import { toPaymentMethodView } from "@/lib/payment-methods";
import { getPaymentAmounts, getQuoteTotalMinor } from "@/lib/order-pricing";
import { prisma } from "@/lib/prisma";
import { getProductionWorkflow, ensureProductionStages } from "@/lib/production-workflow";
import { RoleName } from "@prisma/client";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";

export default async function CustomerOrderPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== RoleName.CUSTOMER) redirect("/dashboard");
  const { conversationId } = await params;
  const order = await prisma.order.findFirst({
    where: { conversationId, customerId: session.user.id },
    include: {
      quotes: { orderBy: { revision: "desc" }, include: { items: true } },
      rosterEntries: { orderBy: [{ jerseyNumber: "asc" }, { playerName: "asc" }] },
      paymentSubmissions: {
        orderBy: { createdAt: "desc" },
        include: { submittedBy: { select: { name: true } } },
      },
      conversation: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              body: true,
              createdAt: true,
              author: { select: { id: true, name: true, role: true } },
              mockupVersion: {
                select: {
                  id: true,
                  version: true,
                  fileName: true,
                  mimeType: true,
                  status: true,
                  reviewNote: true,
                  createdAt: true,
                  reviewedAt: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!order) notFound();

  await ensureProductionStages(conversationId);
  const [workflow, methods] = await Promise.all([
    getProductionWorkflow(conversationId),
    prisma.paymentMethod.findMany({ orderBy: { createdAt: "asc" } }),
  ]);
  if (!workflow) notFound();
  const messages = order.conversation.messages.map((message) => ({
    ...message,
    createdAt: message.createdAt.toISOString(),
    mockupVersion: message.mockupVersion
      ? {
          ...message.mockupVersion,
          createdAt: message.mockupVersion.createdAt.toISOString(),
          reviewedAt: message.mockupVersion.reviewedAt?.toISOString() ?? null,
        }
      : null,
  })) as ChatMessage[];
  const quotes = order.quotes.map((quote) => ({
    ...quote,
    createdAt: quote.createdAt.toISOString(),
    acceptedAt: quote.acceptedAt?.toISOString() ?? null,
    items: quote.items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitAmountMinor: item.unitAmountMinor,
    })),
  }));
  const latestQuote = order.quotes[0];
  const totalMinor = latestQuote?.status === "ACCEPTED" ? getQuoteTotalMinor(latestQuote) : null;
  const payments = order.paymentSubmissions.map((payment) => ({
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
  }));
  const editableRoster = latestQuote?.status !== "ACCEPTED";
  const dueAmounts = totalMinor === null ? null : getPaymentAmounts(totalMinor);

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <BrandLogo href="/customer" />
            <Link href="/customer/messages" className="text-sm font-bold text-orange-600">All orders</Link>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="font-bold">{session.user.name}</span>
            <NotificationCenter />
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <Link href="/customer/messages" className="text-sm font-bold text-orange-600">← Your orders</Link>
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-orange-600">Customer order</p>
          <h1 className="mt-1 text-3xl font-black">{order.orderNumber}</h1>
          {dueAmounts && latestQuote && (
            <p className="mt-2 text-sm text-slate-600">
              Quote total: {new Intl.NumberFormat("en-US", { style: "currency", currency: latestQuote.currency }).format(getQuoteTotalMinor(latestQuote) / 100)}
            </p>
          )}
        </div>
        <CustomerQuotePanel orderId={order.id} quotes={quotes} />
        <RosterManager
          orderId={order.id}
          initialEntries={order.rosterEntries}
          editable={editableRoster}
        />
        <PaymentLedger
          orderId={order.id}
          conversationId={conversationId}
          isAdmin={false}
          totalMinor={totalMinor}
          currency={latestQuote?.status === "ACCEPTED" ? latestQuote.currency : null}
          depositVerified={workflow.depositVerified}
          balanceVerified={workflow.balanceVerified}
          initialPayments={payments}
          paymentMethods={methods.map(toPaymentMethodView)}
        />
        <FulfillmentPanel
          orderId={order.id}
          isAdmin={false}
          balanceVerified={workflow.balanceVerified}
          initialFulfillment={{
            method: order.fulfillmentMethod,
            status: order.fulfillmentStatus,
            address: order.deliveryAddress,
            note: order.fulfillmentNote,
            requestedAt: order.requestedFulfillmentAt?.toISOString() ?? null,
            trackingNumber: order.trackingNumber,
          }}
        />
        <ProductionWorkflowPanel initialWorkflow={workflow} isAdmin={false} />
        <DesignChat conversationId={conversationId} currentUserId={session.user.id} isAdmin={false} messages={messages} />
      </div>
    </main>
  );
}
