"use client";

import { FormEvent, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatMoney, getQuoteTotalMinor } from "@/lib/order-pricing";
import type { QuoteView } from "@/lib/order-types";

type DraftItem = {
  key: number;
  description: string;
  quantity: string;
  unitAmount: string;
};

type Props = {
  orderId: string;
  orderNumber: string;
  currency: string;
  initialQuotes: QuoteView[];
};

function quoteStatus(status: QuoteView["status"]) {
  if (status === "SENT") return "Awaiting customer approval";
  if (status === "ACCEPTED") return "Approved";
  if (status === "REJECTED") return "Changes requested";
  return "Superseded";
}

export function OrderQuoteManager({ orderId, orderNumber, currency: initialCurrency, initialQuotes }: Props) {
  const [quotes, setQuotes] = useState(initialQuotes);
  const [currency, setCurrency] = useState(initialCurrency || "USD");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<DraftItem[]>([
    { key: 1, description: "Jersey", quantity: "1", unitAmount: "" },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [nextKey, setNextKey] = useState(2);
  const latestQuote = quotes[0];

  function updateItem(key: number, field: keyof Omit<DraftItem, "key">, value: string) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, [field]: value } : item));
  }

  async function sendQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const preparedItems = items.map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unitAmountMinor: Math.round(Number(item.unitAmount) * 100),
    }));
    if (preparedItems.some((item) => !item.description || !Number.isInteger(item.quantity) || item.quantity < 1 ||
        !Number.isSafeInteger(item.unitAmountMinor) || item.unitAmountMinor < 0)) {
      setError("Enter a description, positive quantity, and valid price for each line.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}/quotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currency: currency.trim().toUpperCase(), note, items: preparedItems }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send this quote.");
      const quote = {
        ...result.quote,
        createdAt: new Date(result.quote.createdAt).toISOString(),
        acceptedAt: result.quote.acceptedAt ? new Date(result.quote.acceptedAt).toISOString() : null,
      } as QuoteView;
      setQuotes((current) => [quote, ...current]);
      setCurrency(quote.currency);
      setNote("");
      setItems([{ key: nextKey, description: "", quantity: "1", unitAmount: "" }]);
      setNextKey((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send this quote.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-xl font-black">Quote for {orderNumber}</h2>
      <p className="mt-1 text-sm text-slate-500">Add tax or delivery as a manual line item. The customer must approve the quote before paying.</p>

      <form onSubmit={sendQuote} className="mt-5 space-y-4">
        <label className="block text-sm font-bold text-slate-700">
          Currency (three-letter ISO code)
          <input
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
            maxLength={3}
            minLength={3}
            required
            className="mt-1 w-full max-w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 uppercase"
            placeholder="USD"
          />
        </label>
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.key} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_8rem_2.5rem]">
              <input
                value={item.description}
                onChange={(event) => updateItem(item.key, "description", event.target.value)}
                maxLength={200}
                required
                placeholder="Line item (jerseys, tax, delivery…)"
                aria-label="Quote line description"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="1"
                max="500"
                step="1"
                value={item.quantity}
                onChange={(event) => updateItem(item.key, "quantity", event.target.value)}
                required
                aria-label="Quantity"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                value={item.unitAmount}
                onChange={(event) => updateItem(item.key, "unitAmount", event.target.value)}
                required
                aria-label="Unit price"
                placeholder="0.00"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={items.length === 1}
                onClick={() => setItems((current) => current.filter((value) => value.key !== item.key))}
                aria-label="Remove quote line"
                className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-slate-500 disabled:opacity-30"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              setItems((current) => [...current, { key: nextKey, description: "", quantity: "1", unitAmount: "" }]);
              setNextKey((value) => value + 1);
            }}
            className="inline-flex items-center gap-2 text-sm font-bold text-orange-600"
          >
            <Plus size={16} /> Add line item
          </button>
        </div>
        <label className="block text-sm font-bold text-slate-700">
          Note to customer <span className="font-normal text-slate-400">(optional)</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={1000}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
          />
        </label>
        <button disabled={busy} className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50">
          {busy ? "Sending quote…" : "Send quote for approval"}
        </button>
      </form>

      {latestQuote && (
        <div className="mt-6 border-t border-slate-200 pt-5">
          <h3 className="font-black">Latest quote · Revision {latestQuote.revision} · {quoteStatus(latestQuote.status)}</h3>
          <div className="mt-3 space-y-2">
            {latestQuote.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-4 text-sm">
                <span>{item.description} × {item.quantity}</span>
                <span>{formatMoney(latestQuote.currency, item.quantity * item.unitAmountMinor)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-2 font-black">
              <span>Total</span>
              <span>{formatMoney(latestQuote.currency, getQuoteTotalMinor(latestQuote))}</span>
            </div>
          </div>
          {latestQuote.note && <p className="mt-3 text-sm text-slate-500">{latestQuote.note}</p>}
        </div>
      )}
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
