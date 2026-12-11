"use client";

import { useState } from "react";
import { formatMoney, getPaymentAmounts, getQuoteTotalMinor } from "@/lib/order-pricing";
import type { QuoteView } from "@/lib/order-types";

type Props = {
  orderId: string;
  quotes: QuoteView[];
};

export function CustomerQuotePanel({ orderId, quotes: initialQuotes }: Props) {
  const [quotes, setQuotes] = useState(initialQuotes);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const quote = quotes[0];

  async function reviewQuote(action: "accept" | "request_changes") {
    if (action === "request_changes" && !note.trim()) {
      setError("Add a note describing the changes you need.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}/quotes/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit your quote review.");
      setQuotes((current) => current.map((item) => item.id === quote.id ? { ...item, status: result.status } : item));
      setNote("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit your quote review.");
    } finally {
      setBusy(false);
    }
  }

  if (!quote) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-black">Quote</h2>
        <p className="mt-2 text-sm text-slate-500">The admin will send an itemized quote here for your approval.</p>
      </section>
    );
  }

  const total = getQuoteTotalMinor(quote);
  const { depositMinor, balanceMinor } = getPaymentAmounts(total);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-orange-600">Quote · Revision {quote.revision}</p>
          <h2 className="mt-1 text-xl font-black">
            {quote.status === "SENT" ? "Review and approve" :
              quote.status === "ACCEPTED" ? "Quote approved" :
                quote.status === "REJECTED" ? "Changes requested" : "Superseded quote"}
          </h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{quote.currency}</span>
      </div>
      <div className="mt-4 space-y-2">
        {quote.items.map((item) => (
          <div key={item.id} className="flex justify-between gap-4 text-sm">
            <span>{item.description} × {item.quantity}</span>
            <span>{formatMoney(quote.currency, item.quantity * item.unitAmountMinor)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-slate-200 pt-3 font-black">
          <span>Total</span>
          <span>{formatMoney(quote.currency, total)}</span>
        </div>
      </div>
      {quote.note && <p className="mt-3 text-sm text-slate-500">{quote.note}</p>}
      <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
        <p>50% deposit: <b>{formatMoney(quote.currency, depositMinor)}</b></p>
        <p>Remaining balance: <b>{formatMoney(quote.currency, balanceMinor)}</b></p>
      </div>

      {quote.status === "SENT" && (
        <form className="mt-4 space-y-3">
          <label className="block text-sm font-bold text-slate-700">
            Change request note <span className="font-normal text-slate-400">(required only when requesting changes)</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={2}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void reviewQuote("accept")} className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50">
              Approve quote
            </button>
            <button type="button" disabled={busy} onClick={() => void reviewQuote("request_changes")} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold disabled:opacity-50">
              Request changes
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
