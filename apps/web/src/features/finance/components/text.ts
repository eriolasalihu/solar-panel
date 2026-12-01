// Plain helpers shared by the Financa v2 screens (no components here, so
// fast refresh keeps working).

export const contractPath = (id: number) => `/finance/kontratat/${id}`;

/** "30% · 0.3" → "30%"; null share (an annex këst) → "—". */
export const shareText = (bp: number | null) =>
  bp == null
    ? '—'
    : `${Number.isInteger(bp / 100) ? bp / 100 : (bp / 100).toFixed(1)}%`;

/** "checklist:4.3" / "terreni:F7" / "signing" → words for "Sinjali". */
export const signalSourceText = (source: string | null) => {
  if (!source) return null;
  if (source === 'signing') return 'nënshkrimi i kontratës';
  if (source === 'manual') return 'me dorë nga pronari';
  if (source.startsWith('checklist:')) {
    return `hapi ${source.slice('checklist:'.length)} i projektit`;
  }
  if (source.startsWith('terreni:')) {
    return `faza ${source.slice('terreni:'.length)} në Terreni`;
  }
  return source;
};

export const billPath = (id: number) => `/finance/faturat-e-marra/${id}`;
export const supplierPath = (id: number) => `/finance/furnitoret/${id}`;

/** Today in Kosovo as YYYY-MM-DD. */
export const todayIso = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Belgrade' });
export const loanPath = (id: number) => `/finance/kredia/${id}`;

/** The words for a bank line's link: client and invoices, supplier, loan. */
export const linkText = (l: {
  kind?: string | null;
  linkKind?: string | null;
  partner: { name: string } | null;
  supplier: { name: string } | null;
  loan?: { bank: string } | null;
  loanLine?: { no: number } | null;
  invoices: { prodataNo: string | null }[];
}) => {
  const kind = l.kind ?? l.linkKind;
  if (kind === 'receipt') {
    const inv = l.invoices.map((i) => i.prodataNo ?? '—').join(', ');
    return `${l.partner?.name ?? 'Klient'}${inv ? ` · ${inv}` : ''}`;
  }
  if (kind === 'supplier_payment') return l.supplier?.name ?? 'Furnitor';
  if (kind === 'loan') {
    return l.loan
      ? `Kredia · ${l.loan.bank}`
      : `Kredia${l.loanLine ? ` · kësti ${l.loanLine.no}` : ''}`;
  }
  if (kind === 'plain') return 'Me kontën e vet';
  return '—';
};
