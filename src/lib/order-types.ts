export type QuoteItemView = {
  id: string;
  description: string;
  quantity: number;
  unitAmountMinor: number;
};

export type QuoteView = {
  id: string;
  revision: number;
  status: "SENT" | "ACCEPTED" | "REJECTED" | "SUPERSEDED";
  currency: string;
  note: string | null;
  createdAt: string;
  acceptedAt: string | null;
  items: QuoteItemView[];
};

export type RosterEntryView = {
  id: string;
  playerName: string;
  jerseyNumber: string;
  size: string;
};

export type PaymentSubmissionView = {
  id: string;
  kind: "DEPOSIT" | "BALANCE";
  amountMinor: number;
  currency: string;
  paymentMethodLabel: string | null;
  transactionReference: string | null;
  note: string | null;
  fileName: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  submitterName: string;
  reviewUrl: string;
};

export type PaymentOptionView = {
  id: string;
  provider: "ZELLE" | "VENMO" | "GCASH" | "MAYA";
  accountName: string | null;
  paymentUrl: string | null;
  qrUrl: string | null;
};

export type StaffOptionView = {
  id: string;
  name: string;
  department: string;
};
