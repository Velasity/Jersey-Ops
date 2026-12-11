"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
type FulfillmentMethod = "DELIVERY" | "PICKUP";
type FulfillmentStatus = "NOT_SCHEDULED" | "SCHEDULED" | "READY" | "IN_TRANSIT" | "COMPLETED";

type FulfillmentView = {
  method: FulfillmentMethod | null;
  status: FulfillmentStatus;
  address: string | null;
  note: string | null;
  requestedAt: string | null;
  trackingNumber: string | null;
};

type Props = {
  orderId: string;
  isAdmin: boolean;
  balanceVerified: boolean;
  initialFulfillment: FulfillmentView;
};

const statusLabels: Record<FulfillmentStatus, string> = {
  NOT_SCHEDULED: "Request received",
  SCHEDULED: "Scheduled",
  READY: "Ready",
  IN_TRANSIT: "In transit",
  COMPLETED: "Completed",
};

export function FulfillmentPanel({ orderId, isAdmin, balanceVerified, initialFulfillment }: Props) {
  const [fulfillment, setFulfillment] = useState(initialFulfillment);
  const [method, setMethod] = useState<FulfillmentMethod>(initialFulfillment.method ?? "PICKUP");
  const [address, setAddress] = useState(initialFulfillment.address ?? "");
  const [requestedAt, setRequestedAt] = useState(initialFulfillment.requestedAt?.slice(0, 10) ?? "");
  const [note, setNote] = useState(initialFulfillment.note ?? "");
  const [trackingNumber, setTrackingNumber] = useState(initialFulfillment.trackingNumber ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/${orderId}/fulfillment`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load fulfillment status.");
      const current = result.fulfillment as FulfillmentView;
      setFulfillment(current);
      setMethod(current.method ?? "PICKUP");
      setAddress(current.address ?? "");
      setRequestedAt(current.requestedAt?.slice(0, 10) ?? "");
      setTrackingNumber(current.trackingNumber ?? "");
      setNote(current.note ?? "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh fulfillment status.");
    }
  }, [orderId]);

  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/orders/${orderId}/fulfillment`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, address, requestedAt: requestedAt || undefined, note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit the fulfillment request.");
      await refresh();
      setSuccess("Fulfillment preference sent to the admin.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit the fulfillment request.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(status: FulfillmentStatus) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/orders/${orderId}/fulfillment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, requestedAt: requestedAt || undefined, trackingNumber, note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update fulfillment.");
      await refresh();
      setSuccess("Fulfillment status updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update fulfillment.");
    } finally {
      setBusy(false);
    }
  }

  const nextStatus: FulfillmentStatus | null =
    fulfillment.status === "NOT_SCHEDULED" ? "SCHEDULED" :
      fulfillment.status === "SCHEDULED" ? "READY" :
        fulfillment.status === "READY" ? (fulfillment.method === "DELIVERY" ? "IN_TRANSIT" : "COMPLETED") :
          fulfillment.status === "IN_TRANSIT" ? "COMPLETED" : null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-orange-600">Pickup and delivery</p>
          <h2 className="mt-1 text-xl font-black">Fulfillment</h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{statusLabels[fulfillment.status]}</span>
      </div>

      {!isAdmin && fulfillment.status === "NOT_SCHEDULED" && (
        <form onSubmit={submitRequest} className="mt-4 space-y-3">
          <label className="block text-sm font-bold">
            Preference
            <select value={method} onChange={(event) => setMethod(event.target.value as FulfillmentMethod)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="PICKUP">Pickup</option>
              <option value="DELIVERY">Delivery</option>
            </select>
          </label>
          {method === "DELIVERY" && (
            <label className="block text-sm font-bold">
              Delivery address
              <textarea value={address} onChange={(event) => setAddress(event.target.value)} maxLength={500} required rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
            </label>
          )}
          <label className="block text-sm font-bold">
            Preferred date <span className="font-normal text-slate-400">(optional)</span>
            <input type="date" value={requestedAt} onChange={(event) => setRequestedAt(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
          </label>
          <label className="block text-sm font-bold">
            Note <span className="font-normal text-slate-400">(optional)</span>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
          </label>
          <p className="text-sm text-slate-500">The admin will confirm scheduling after the remaining balance is verified.</p>
          <button disabled={busy} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-black text-white disabled:opacity-50">{busy ? "Sending…" : "Request pickup or delivery"}</button>
        </form>
      )}

      {fulfillment.method && (
        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
          <p><b>Method:</b> {fulfillment.method === "PICKUP" ? "Pickup" : "Delivery"}</p>
          {fulfillment.address && <p><b>Delivery address:</b> {fulfillment.address}</p>}
          {fulfillment.requestedAt && <p><b>Requested date:</b> {new Date(fulfillment.requestedAt).toLocaleDateString()}</p>}
          {fulfillment.trackingNumber && <p><b>Tracking number:</b> {fulfillment.trackingNumber}</p>}
          {fulfillment.note && <p><b>Note:</b> {fulfillment.note}</p>}
        </div>
      )}

      {isAdmin && fulfillment.method && fulfillment.status !== "COMPLETED" && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-bold">
            Scheduled date
            <input type="date" value={requestedAt} onChange={(event) => setRequestedAt(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
          </label>
          {fulfillment.method === "DELIVERY" && nextStatus === "IN_TRANSIT" && (
            <label className="block text-sm font-bold">
              Tracking number
              <input value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} maxLength={100} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
            </label>
          )}
          <label className="block text-sm font-bold">
            Fulfillment note
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal" />
          </label>
          {!balanceVerified && <p className="text-sm font-semibold text-amber-700">Verify the remaining balance before scheduling pickup or delivery.</p>}
          {nextStatus && (
            <button type="button" disabled={busy || !balanceVerified || (nextStatus === "IN_TRANSIT" && !trackingNumber.trim())} onClick={() => void updateStatus(nextStatus)} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-black text-white disabled:opacity-40">
              {busy ? "Updating…" : `Mark ${statusLabels[nextStatus].toLowerCase()}`}
            </button>
          )}
        </div>
      )}
      {!isAdmin && fulfillment.status !== "NOT_SCHEDULED" && fulfillment.method && (
        <p className="mt-4 text-sm text-slate-600">Your {fulfillment.method.toLowerCase()} is {statusLabels[fulfillment.status].toLowerCase()}.</p>
      )}
      {success && <p role="status" className="mt-3 text-sm font-semibold text-emerald-700">{success}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
