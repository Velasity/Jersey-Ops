"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  paymentProviderLabels,
  type PaymentMethodView,
} from "@/lib/payment-methods";

type Props = {
  initialMethods: PaymentMethodView[];
};

export function CustomerPaymentOptions({ initialMethods }: Props) {
  const [methods, setMethods] = useState(initialMethods);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/payment-methods", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load payment options.");
      setMethods(result.paymentMethods as PaymentMethodView[]);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh payment options.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-xs font-black uppercase tracking-wider text-orange-600">Third-party payments</p>
        <h2 className="mt-1 text-2xl font-black">Payment options</h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose a method below to open its payment link or scan its QR code. Confirm the amount with the admin; payments are verified manually.
        </p>
      </div>

      {methods.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Payment options will appear here when the admin adds them.
        </p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {methods.map((method) => (
            <article key={method.id} className="rounded-xl border border-slate-200 p-4">
              <h3 className="font-black">{paymentProviderLabels[method.provider]}</h3>
              {method.accountName && <p className="mt-1 text-sm text-slate-500">{method.accountName}</p>}
              {method.qrUrl && (
                <Image
                  src={method.qrUrl}
                  alt={`${paymentProviderLabels[method.provider]} payment QR code`}
                  width={280}
                  height={280}
                  unoptimized
                  className="mx-auto mt-3 aspect-square w-full max-w-56 rounded-lg border border-slate-200 bg-white object-contain p-2"
                />
              )}
              {method.paymentUrl && (
                <a
                  href={method.paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-orange-500 px-3 py-2.5 text-center text-sm font-black text-white hover:bg-orange-600"
                >
                  Pay with {paymentProviderLabels[method.provider]}
                </a>
              )}
            </article>
          ))}
        </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
