"use client";

import { useState } from "react";

type Props = {
  label?: string;
};

export function NewOrderButton({ label = "Start a new order" }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function createOrder() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/customer/orders", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not start a new order.");
      window.location.assign(`/customer/messages/${result.order.conversationId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not start a new order.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={createOrder}
        disabled={busy}
        className="rounded-lg bg-orange-500 px-5 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Starting order…" : label}
      </button>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
    </div>
  );
}
