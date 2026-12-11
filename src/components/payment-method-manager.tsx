"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  paymentProviderLabels,
  paymentProviders,
  type PaymentMethodView,
} from "@/lib/payment-methods";

type Props = {
  initialMethods: PaymentMethodView[];
};

export function PaymentMethodManager({ initialMethods }: Props) {
  const [methods, setMethods] = useState(initialMethods);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/payment-methods", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load payment methods.");
      setMethods(result.paymentMethods as PaymentMethodView[]);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh payment methods.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function addPaymentMethod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const qrFile = formData.get("qr");
    const hasQr = qrFile instanceof File && qrFile.size > 0;
    if (!String(formData.get("paymentUrl") || "").trim() && !hasQr) {
      setError("Add a payment link, a QR image, or both.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/payment-methods", { method: "POST", body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not add this payment method.");
      setMethods((current) => [...current, result.paymentMethod as PaymentMethodView]);
      form.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add this payment method.");
    } finally {
      setBusy(false);
    }
  }

  async function removePaymentMethod(method: PaymentMethodView) {
    if (!window.confirm(`Remove ${paymentProviderLabels[method.provider]} payment details?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/payment-methods/${method.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not remove this payment method.");
      setMethods((current) => current.filter((item) => item.id !== method.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove this payment method.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-black">Add payment option</h2>
        <p className="mt-1 text-sm text-slate-500">
          Add a payment link, a PNG/JPEG QR code up to 5 MB, or both. Customers can choose from every option you add.
        </p>
        <form onSubmit={addPaymentMethod} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-bold text-slate-700">
            Payment provider
            <select
              name="provider"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              {paymentProviders.map((provider) => (
                <option key={provider} value={provider}>{paymentProviderLabels[provider]}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-bold text-slate-700">
            Account name or payment note <span className="font-normal text-slate-400">(optional)</span>
            <input
              name="accountName"
              maxLength={100}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
              placeholder="Recipient name or username"
            />
          </label>
          <label className="text-sm font-bold text-slate-700 md:col-span-2">
            Secure payment link <span className="font-normal text-slate-400">(optional)</span>
            <input
              name="paymentUrl"
              type="url"
              maxLength={2048}
              pattern="https://.*"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
              placeholder="https://..."
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              Use the HTTPS payment link provided by the selected service.
            </span>
          </label>
          <label className="text-sm font-bold text-slate-700 md:col-span-2">
            QR code image <span className="font-normal text-slate-400">(optional, PNG or JPEG)</span>
            <input
              name="qr"
              type="file"
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>
          <button
            disabled={busy}
            className="rounded-lg bg-orange-500 px-4 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 md:col-span-2 md:justify-self-start"
          >
            Add payment option
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-black">Customer payment options</h2>
          <span className="text-sm font-semibold text-slate-500">{methods.length} configured</span>
        </div>
        {methods.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No payment options yet. Add a link or QR code above to show it on the customer dashboard.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {methods.map((method) => (
              <article key={method.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-black">{paymentProviderLabels[method.provider]}</h3>
                    {method.accountName && <p className="mt-1 text-sm text-slate-500">{method.accountName}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removePaymentMethod(method)}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
                {method.qrUrl && (
                  <Image
                    src={method.qrUrl}
                    alt={`${paymentProviderLabels[method.provider]} payment QR code`}
                    width={240}
                    height={240}
                    unoptimized
                    className="mx-auto mt-4 h-40 w-40 rounded-lg border border-slate-200 object-contain p-2"
                  />
                )}
                {method.paymentUrl && (
                  <a
                    href={method.paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-block text-sm font-bold text-orange-600 underline"
                  >
                    Open payment link
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
    </div>
  );
}
