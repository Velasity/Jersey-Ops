export function getQuoteTotalMinor(quote: {
  items: Array<{ quantity: number; unitAmountMinor: number }>;
}) {
  return quote.items.reduce(
    (total, item) => total + item.quantity * item.unitAmountMinor,
    0,
  );
}

export function getPaymentAmounts(totalMinor: number) {
  const depositMinor = Math.ceil(totalMinor / 2);
  return { depositMinor, balanceMinor: totalMinor - depositMinor };
}

export function formatMoney(currency: string, amountMinor: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amountMinor / 100);
}
