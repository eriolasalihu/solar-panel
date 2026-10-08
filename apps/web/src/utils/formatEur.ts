const eur = new Intl.NumberFormat('sq-AL', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 2,
});

/** 1234.5 -> "1234,50 €", 12345 -> "12 345,00 €" (Albanian formatting, euro). */
export const formatEur = (amount: number) => eur.format(amount);
