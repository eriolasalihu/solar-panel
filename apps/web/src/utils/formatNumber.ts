// German grouping ("9.000", "7,15") with the dot swapped for a no-break
// space, as the client's PDF writes numbers: "9 000 kWh", "7,15 kWp".
const formatters = new Map<number, Intl.NumberFormat>();

/** 9000 -> "9 000", 7.1534 -> "7,15" (`decimals` = 2), 33.8 -> "34". */
export const formatNumber = (value: number, decimals = 0) => {
  let formatter = formatters.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: decimals,
    });
    formatters.set(decimals, formatter);
  }
  return formatter.format(value).replace(/\./g, ' ');
};

/** Whole euros the PDF's way: 4920 -> "€ 4 920". */
export const formatEuro = (amount: number) =>
  `€ ${formatNumber(Math.round(amount))}`;
