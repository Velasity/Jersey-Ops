import type { PaymentMethod } from "@prisma/client";

export const paymentProviders = ["ZELLE", "VENMO", "GCASH", "MAYA"] as const;

export type PaymentProvider = (typeof paymentProviders)[number];

export const paymentProviderLabels: Record<PaymentProvider, string> = {
  ZELLE: "Zelle",
  VENMO: "Venmo",
  GCASH: "GCash",
  MAYA: "Maya",
};

export type PaymentMethodView = {
  id: string;
  provider: PaymentProvider;
  accountName: string | null;
  paymentUrl: string | null;
  qrFileName: string | null;
  qrUrl: string | null;
  createdAt: string;
};

export function toPaymentMethodView(method: PaymentMethod): PaymentMethodView {
  const provider = paymentProviders.find((value) => value === method.provider);
  if (!provider) throw new Error(`Unsupported payment provider: ${method.provider}`);

  return {
    id: method.id,
    provider,
    accountName: method.accountName,
    paymentUrl: method.paymentUrl,
    qrFileName: method.qrFileName,
    qrUrl: method.qrStorageKey ? `/api/payment-methods/${method.id}/qr` : null,
    createdAt: method.createdAt.toISOString(),
  };
}
