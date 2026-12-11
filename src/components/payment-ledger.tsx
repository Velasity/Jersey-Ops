"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { formatMoney, getPaymentAmounts } from "@/lib/order-pricing";
import { paymentProviderLabels, type PaymentMethodView } from "@/lib/payment-methods";
import type { PaymentSubmissionView } from "@/lib/order-types";

type Props = {
  orderId: string;
  conversationId: string;
  isAdmin: boolean;
  totalMinor: number | null;
  currency: string | null;
  depositVerified: boolean;
  balanceVerified: boolean;
  initialPayments: PaymentSubmissionView[];
  paymentMethods: PaymentMethodView[];
};

function paymentLabel(kind: PaymentSubmissionView["kind"]) {
  return kind === "DEPOSIT" ? "50% deposit" : "Remaining balance";
}

function statusLabel(status: PaymentSubmissionView["status"]) {
  if (status === "PENDING") return "Waiting for review";
  if (status === "APPROVED") return "Approved";
  return "Rejected";
}

export function PaymentLedger({
  orderId,
  conversationId,
  isAdmin,
  totalMinor,
  currency,
  depositVerified: initialDepositVerified,
  balanceVerified: initialBalanceVerified,
  initialPayments,
  paymentMethods,
}: Props) {
  const [payments, setPayments] = useState(initialPayments);
  const [depositVerified, setDepositVerified] = useState(initialDepositVerified);
  const [balanceVerified, setBalanceVerified] = useState(initialBalanceVerified);
  const [selectedMethod, setSelectedMethod] = useState(paymentMethods[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [reviewNote, setReviewNote] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const amounts = totalMinor === null ? null : getPaymentAmounts(totalMinor);
  const selectedPaymentMethod = paymentMethods.find((method) => method.id === selectedMethod);

  const refresh = useCallback(async () => {
    try {
      const [paymentsResponse, workflowResponse] = await Promise.all([
        fetch(`/api/orders/${orderId}/payments`, { cache: "no-store" }),
        fetch(`/api/conversations/${conversationId}/workflow`, { cache: "no-store" }),
      ]);
      const [paymentsResult, workflowResult] = await Promise.all([
        paymentsResponse.json(),
        workflowResponse.json(),
      ]);
      if (!paymentsResponse.ok) throw new Error(paymentsResult.error || "Could not load payment records.");
      if (!workflowResponse.ok) throw new Error(workflowResult.error || "Could not load payment status.");
      setPayments(paymentsResult.payments as PaymentSubmissionView[]);
      setDepositVerified(workflowResult.workflow.depositVerified);
      setBalanceVerified(workflowResult.workflow.balanceVerified);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh payment records.");
    }
  }, [conversationId, orderId]);

  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function submitProof(event: FormEvent<HTMLFormElement>, kind: PaymentSubmissionView["kind"]) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!selectedMethod) {
      setError("The admin has not configured a payment method yet.");
      return;
    }
    const receipt = form.elements.namedItem("receipt");
    if (!(receipt instanceof HTMLInputElement) || !receipt.files?.[0]) {
      setError("Attach your payment receipt before submitting.");
      return;
    }
    if (receipt.files[0].size > 8 * 1024 * 1024) {
      setError("The receipt must be no larger than 8 MB.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const formData = new FormData(form);
      formData.set("kind", kind);
      formData.set("paymentMethodId", selectedMethod);
      const response = await fetch(`/api/orders/${orderId}/payments`, { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit the payment receipt.");
      form.reset();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit the payment receipt.");
    } finally {
      setBusy(false);
    }
  }

  async function reviewPayment(paymentId: string, action: "approve" | "reject") {
    const note = reviewNote[paymentId]?.trim() ?? "";
    if (action === "reject" && !note) {
      setError("Add a note explaining why the receipt was rejected.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not review this receipt.");
      setReviewNote((current) => ({ ...current, [paymentId]: "" }));
      await refresh();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not review this receipt.");
    } finally {
      setBusy(false);
    }
  }

  const pendingForKind = (kind: PaymentSubmissionView["kind"]) =>
    payments.some((payment) => payment.kind === kind && payment.status === "PENDING");
  const depositDue = !depositVerified && !pendingForKind("DEPOSIT");
  const balanceDue = depositVerified && !balanceVerified && !pendingForKind("BALANCE");

  return (
    <section id={isAdmin ? "payments" : undefined} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-xs font-black uppercase tracking-wider text-orange-600">Payments</p>
        <h2 className="mt-1 text-xl font-black">Payment ledger and receipts</h2>
        <p className="mt-1 text-sm text-slate-500">
          Payments are made through the selected third-party provider. An admin verifies each receipt before production continues.
        </p>
      </div>

      {totalMinor === null || !currency ? (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Approve a quote to see the deposit and balance amounts.</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className={`rounded-xl border p-4 ${depositVerified ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
            <p className="text-sm font-bold">50% deposit</p>
            <p className="mt-1 text-lg font-black">{formatMoney(currency, amounts!.depositMinor)}</p>
            <p className="mt-1 text-xs">{depositVerified ? "Verified" : pendingForKind("DEPOSIT") ? "Receipt submitted · awaiting review" : "Due before printing"}</p>
          </div>
          <div className={`rounded-xl border p-4 ${balanceVerified ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
            <p className="text-sm font-bold">Remaining balance</p>
            <p className="mt-1 text-lg font-black">{formatMoney(currency, amounts!.balanceMinor)}</p>
            <p className="mt-1 text-xs">{balanceVerified ? "Verified" : !depositVerified ? "Due after deposit verification" : pendingForKind("BALANCE") ? "Receipt submitted · awaiting review" : "Due before fulfillment"}</p>
          </div>
        </div>
      )}

      {!isAdmin && totalMinor !== null && currency && !depositVerified && depositDue && (
        <form onSubmit={(event) => void submitProof(event, "DEPOSIT")} className="mt-5 space-y-3 rounded-xl border border-orange-200 bg-orange-50/50 p-4">
          <h3 className="font-black">Submit deposit receipt</h3>
          {paymentMethods.length === 0 ? (
            <p className="text-sm text-slate-600">Payment instructions will appear when the admin configures a payment option.</p>
          ) : (
            <>
              <label className="block text-sm font-bold">
                Pay with
                <select value={selectedMethod} onChange={(event) => setSelectedMethod(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  {paymentMethods.map((method) => (
                    <option key={method.id} value={method.id}>{paymentProviderLabels[method.provider]}{method.accountName ? ` · ${method.accountName}` : ""}</option>
                  ))}
                </select>
              </label>
              {selectedPaymentMethod?.paymentUrl && (
                <a href={selectedPaymentMethod.paymentUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white">
                  Open {paymentProviderLabels[selectedPaymentMethod.provider]}
                </a>
              )}
              {selectedPaymentMethod?.qrUrl && (
                <Image src={selectedPaymentMethod.qrUrl} alt={`${paymentProviderLabels[selectedPaymentMethod.provider]} payment QR`} width={160} height={160} unoptimized className="rounded-lg border border-slate-200 bg-white object-contain" />
              )}
              <label className="block text-sm font-bold">
                Receipt (PNG, JPEG, or PDF · max 8 MB)
                <input name="receipt" type="file" accept="image/png,image/jpeg,application/pdf" required className="mt-1 block w-full text-sm" />
              </label>
              <input name="transactionReference" maxLength={200} placeholder="Transaction/reference number (optional)" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <textarea name="note" maxLength={1000} rows={2} placeholder="Additional payment details (optional)" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <button disabled={busy} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-black text-white disabled:opacity-50">
                {busy ? "Submitting…" : "Submit receipt"}
              </button>
            </>
          )}
        </form>
      )}

      {!isAdmin && totalMinor !== null && currency && depositVerified && !balanceVerified && balanceDue && (
        <form onSubmit={(event) => void submitProof(event, "BALANCE")} className="mt-5 space-y-3 rounded-xl border border-orange-200 bg-orange-50/50 p-4">
          <h3 className="font-black">Submit remaining-balance receipt</h3>
          {paymentMethods.length === 0 ? (
            <p className="text-sm text-slate-600">Payment instructions will appear when the admin configures a payment option.</p>
          ) : (
            <>
              <label className="block text-sm font-bold">
                Pay with
                <select value={selectedMethod} onChange={(event) => setSelectedMethod(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  {paymentMethods.map((method) => (
                    <option key={method.id} value={method.id}>{paymentProviderLabels[method.provider]}{method.accountName ? ` · ${method.accountName}` : ""}</option>
                  ))}
                </select>
              </label>
              {selectedPaymentMethod?.paymentUrl && (
                <a href={selectedPaymentMethod.paymentUrl} target="_blank" rel="noreferrer" className="inline-flex rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white">
                  Open {paymentProviderLabels[selectedPaymentMethod.provider]}
                </a>
              )}
              {selectedPaymentMethod?.qrUrl && (
                <Image src={selectedPaymentMethod.qrUrl} alt={`${paymentProviderLabels[selectedPaymentMethod.provider]} payment QR`} width={160} height={160} unoptimized className="rounded-lg border border-slate-200 bg-white object-contain" />
              )}
              <label className="block text-sm font-bold">
                Receipt (PNG, JPEG, or PDF · max 8 MB)
                <input name="receipt" type="file" accept="image/png,image/jpeg,application/pdf" required className="mt-1 block w-full text-sm" />
              </label>
              <input name="transactionReference" maxLength={200} placeholder="Transaction/reference number (optional)" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <textarea name="note" maxLength={1000} rows={2} placeholder="Additional payment details (optional)" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
              <button disabled={busy} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-black text-white disabled:opacity-50">
                {busy ? "Submitting…" : "Submit receipt"}
              </button>
            </>
          )}
        </form>
      )}

      <div className="mt-5 space-y-3">
        <h3 className="font-black">Receipt history</h3>
        {payments.map((payment) => (
          <article key={payment.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold">{paymentLabel(payment.kind)} · {formatMoney(payment.currency, payment.amountMinor)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {payment.paymentMethodLabel || "Payment provider"} · Submitted by {payment.submitterName} · {new Date(payment.createdAt).toLocaleString()}
                </p>
                {payment.transactionReference && <p className="mt-1 text-xs text-slate-500">Reference: {payment.transactionReference}</p>}
                {payment.note && <p className="mt-1 text-sm text-slate-600">{payment.note}</p>}
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${payment.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" : payment.status === "REJECTED" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                {statusLabel(payment.status)}
              </span>
            </div>
            {payment.fileName && (
              payment.fileName.toLowerCase().endsWith(".pdf")
                ? <a href={payment.reviewUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-bold text-orange-700">Open {payment.fileName}</a>
                : <a href={payment.reviewUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block"><Image src={payment.reviewUrl} alt="Submitted payment receipt" width={240} height={180} unoptimized className="max-h-44 w-auto rounded-lg border border-slate-200 object-contain" /></a>
            )}
            {payment.adminNote && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">Admin note: {payment.adminNote}</p>}
            {isAdmin && payment.status === "PENDING" && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <label className="block text-xs font-bold text-slate-600">
                  Review note
                  <textarea value={reviewNote[payment.id] ?? ""} onChange={(event) => setReviewNote((current) => ({ ...current, [payment.id]: event.target.value }))} maxLength={500} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal" placeholder="Required if rejecting" />
                </label>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void reviewPayment(payment.id, "approve")} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve receipt</button>
                  <button type="button" disabled={busy} onClick={() => void reviewPayment(payment.id, "reject")} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">Reject receipt</button>
                </div>
              </div>
            )}
          </article>
        ))}
        {payments.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No payment receipts have been submitted.</p>}
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
