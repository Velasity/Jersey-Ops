import { auth } from "@/auth";
import { DesignChat, type ChatMessage } from "@/components/design-chat";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { ProductionWorkflowPanel } from "@/components/production-workflow-panel";
import { OrderQuoteManager } from "@/components/order-quote-manager";
import { PaymentLedger } from "@/components/payment-ledger";
import { FulfillmentPanel } from "@/components/fulfillment-panel";
import { RosterManager } from "@/components/roster-manager";
import { NotificationCenter } from "@/components/notification-center";
import { StageAssignmentPanel } from "@/components/stage-assignment-panel";
import { getQuoteTotalMinor } from "@/lib/order-pricing";
import { canAccessAdmin } from "@/lib/permissions";
import { ensureProductionStages, getProductionWorkflow } from "@/lib/production-workflow";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";

export default async function AdminConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessAdmin(session.user.role)) redirect("/customer");
  const { conversationId } = await params;

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      customer: { select: { id: true, name: true, email: true } },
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
  });
  if (!conversation) notFound();
  const order = await prisma.order.findUnique({
    where: { conversationId },
    include: {
      quotes: { orderBy: { revision: "desc" }, include: { items: true } },
      rosterEntries: { orderBy: [{ jerseyNumber: "asc" }, { playerName: "asc" }] },
      paymentSubmissions: {
        orderBy: { createdAt: "desc" },
        include: { submittedBy: { select: { name: true } } },
      },
    },
  });
  await ensureProductionStages(conversation.id);
  const workflow = await getProductionWorkflow(conversation.id);
  if (!workflow) notFound();
  const [productionStages, staffUsers] = await Promise.all([
    prisma.productionStage.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      select: { stage: true, assignedToId: true, dueAt: true },
    }),
    prisma.user.findMany({
      where: { role: "STAFF", active: true, staff: { isNot: null } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, staff: { select: { department: { select: { name: true } } } } },
    }),
  ]);
  const staffOptions = staffUsers.map((user) => ({
    id: user.id,
    name: user.name,
    department: user.staff?.department.name ?? "",
  }));
  const stageAssignments = productionStages.map((stage) => ({
    stage: stage.stage,
    assignedToId: stage.assignedToId,
    dueAt: stage.dueAt?.toISOString() ?? null,
  }));
  const quoteViews = order?.quotes.map((quote) => ({
    ...quote,
    createdAt: quote.createdAt.toISOString(),
    acceptedAt: quote.acceptedAt?.toISOString() ?? null,
  })) ?? [];
  const latestQuote = order?.quotes[0];
  const totalMinor = latestQuote?.status === "ACCEPTED" ? getQuoteTotalMinor(latestQuote) : null;
  const payments = order?.paymentSubmissions.map((payment) => ({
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
  })) ?? [];

  const messages = conversation.messages.map((message) => ({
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

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <BrandLogo href="/admin" roleLabel="ADMIN" inverted />
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-300">{session.user.name}</span>
            <NotificationCenter inverted />
            <ThemeToggle inverted />
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-6 py-8">
        <Link href="/admin/messages" className="text-sm font-bold text-orange-600">← All conversations</Link>
        <h1 className="mt-4 text-3xl font-black">{conversation.customer.name}</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">{conversation.customer.email}</p>
        {order && (
          <div className="mb-6 space-y-6">
            <OrderQuoteManager
              orderId={order.id}
              orderNumber={order.orderNumber}
              currency={order.currency}
              initialQuotes={quoteViews}
            />
            <RosterManager orderId={order.id} initialEntries={order.rosterEntries} editable />
            <PaymentLedger
              orderId={order.id}
              conversationId={conversation.id}
              isAdmin
              totalMinor={totalMinor}
              currency={latestQuote?.status === "ACCEPTED" ? latestQuote.currency : null}
              depositVerified={workflow.depositVerified}
              balanceVerified={workflow.balanceVerified}
              initialPayments={payments}
              paymentMethods={[]}
            />
            <FulfillmentPanel
              orderId={order.id}
              isAdmin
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
            <StageAssignmentPanel conversationId={conversationId} stages={stageAssignments} staff={staffOptions} />
          </div>
        )}
        <div className="mb-6">
          <ProductionWorkflowPanel initialWorkflow={workflow} isAdmin />
        </div>
        <DesignChat
          conversationId={conversation.id}
          currentUserId={session.user.id}
          isAdmin
          messages={messages}
        />
      </div>
    </main>
  );
}
