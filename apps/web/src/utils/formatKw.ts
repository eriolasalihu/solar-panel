/** 12.5 -> "12,5 kW", 1500 -> "1,5 MW". */
export const formatKw = (kw: number) =>
  kw >= 1000
    ? `${(kw / 1000).toLocaleString('sq-AL', { maximumFractionDigits: 2 })} MW`
    : `${kw.toLocaleString('sq-AL', { maximumFractionDigits: 2 })} kW`;
