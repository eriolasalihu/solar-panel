import {
  IconAlertTriangle,
  IconBan,
  IconCircleCheck,
  IconCircleDashed,
  IconClock,
  IconFileInvoice,
  IconFlag,
  IconLink,
  IconLinkOff,
  IconProgress,
  IconSend,
  type Icon,
} from '@tabler/icons-react';
import type { StatusLook, Tone } from '@/config';

// Albanian labels for every status and kind in Financa v2 (spec 6 and 8).
// Keys match the API: the engine's lowercase statuses ("gati", "e_hapur")
// and Prisma's uppercase enums ("CLIENT", "CLIENT_INVOICE"). Tones are the
// app's (src/config/tones.ts); "late" never appears (rule 8.0).

const look = (label: string, tone: Tone, icon: Icon): StatusLook => ({
  label,
  tone,
  icon,
});

/** The look of a key, or a neutral pill with the key itself. */
export const lookOf = (map: Record<string, StatusLook>, key: string) =>
  map[key] ?? look(key, 'neutral', IconCircleDashed);

export const INSTALLMENT_STATUS: Record<string, StatusLook> = {
  planifikuar: look('I planifikuar', 'neutral', IconCircleDashed),
  gati: look('Gati për faturim', 'success', IconFlag),
  per_faturim: look('Te Erza', 'warning', IconSend),
  faturuar: look('Faturuar', 'info', IconFileInvoice),
  pjeserisht: look('Pjesërisht paguar', 'info', IconProgress),
  paguar: look('Paguar', 'success', IconCircleCheck),
};

export const INVOICE_STATUS: Record<string, StatusLook> = {
  e_hapur: look('E hapur', 'info', IconFileInvoice),
  pjeserisht: look('Pjesërisht e paguar', 'warning', IconProgress),
  e_paguar: look('E paguar', 'success', IconCircleCheck),
  e_anuluar: look('E anuluar', 'neutral', IconBan),
};

export const BILL_STATUS: Record<string, StatusLook> = {
  e_re: look('E re', 'neutral', IconCircleDashed),
  ne_kontroll: look('Në kontroll', 'info', IconProgress),
  ne_rregull: look('Në rregull', 'success', IconCircleCheck),
  kontestuar: look('Kontestuar', 'danger', IconAlertTriangle),
  pranuar_me_diference: look(
    'Pranuar me diferencë',
    'warning',
    IconCircleCheck,
  ),
  pritet_note: look('Pritet notë kreditore', 'warning', IconClock),
  mbyllur_me_note: look(
    'Mbyllur me notë kreditore',
    'success',
    IconCircleCheck,
  ),
  e_anuluar: look('E anuluar', 'neutral', IconBan),
};

/** The five steps of the status strip on Faturat e marra (8.4). */
export const BILL_STRIP = [
  'e_re',
  'ne_kontroll',
  'ne_rregull',
  'kontestuar',
  'pritet_note',
] as const;

/** "Ku shkon" (6.2), keyed by the API enum. */
export const BILL_TAG: Record<string, { label: string; tone: Tone }> = {
  PROJECT: { label: 'Projekt', tone: 'info' },
  STOCK: { label: 'Stoku', tone: 'primary' },
  COMPANY: { label: 'Kompania', tone: 'neutral' },
};

export const SUPPLIER_STATE: Record<string, StatusLook> = {
  borxh: look('Borxh', 'warning', IconClock),
  barazuar: look('Barazuar', 'success', IconCircleCheck),
  avans_i_dhene: look('Avans i dhënë', 'info', IconProgress),
};

/** Supplier types (spec 5). There is no "qira" type. */
export const SUPPLIER_TYPE: Record<string, string> = {
  PRODHUES_JASHTE: 'Prodhues jashtë vendit',
  FURNITOR_VENDOR: 'Furnitor vendor',
  NENKONTRAKTOR: 'Nënkontraktor',
  TRANSPORT: 'Transport & shpedicion',
  DOGANE: 'Doganë & agjent doganor',
  SHERBIME: 'Shërbime',
  BANKE: 'Bankë & sigurim',
  INSTITUCION: 'Institucion',
};

export const CONTRACT_TYPE: Record<string, string> = {
  CLIENT: 'Klient',
  SUPPLIER: 'Furnitor',
  SUBCONTRACTOR: 'Nënkontraktor',
  SERVICE: 'Shërbim',
  BANK: 'Bankë',
  INSURANCE: 'Sigurim',
};

export const CONTRACT_STATUS: Record<string, StatusLook> = {
  DRAFT: look('Draft', 'neutral', IconCircleDashed),
  ACTIVE: look('Aktive', 'success', IconCircleCheck),
  FINISHED: look('E përfunduar', 'neutral', IconCircleCheck),
};

export const SIGNAL: Record<string, string> = {
  SIGNING: 'Nënshkrimi i kontratës',
  PHASE: 'Faza e projektit',
  MANUAL: 'Me dorë (pronari)',
};

export const FORECAST_RESULT: Record<string, StatusLook> = {
  mjafton: look('Mjafton', 'success', IconCircleCheck),
  ngushte: look('Ngushtë', 'warning', IconClock),
  me_overdraft: look('Me overdraft', 'warning', IconClock),
  nuk_mjafton: look('Nuk mjafton', 'danger', IconAlertTriangle),
};

export const LOAN_LINE_STATUS: Record<string, StatusLook> = {
  paguar: look('Paguar', 'success', IconCircleCheck),
  i_ardhshmi: look('I ardhshmi', 'info', IconClock),
  per_tu_paguar: look('Për t’u paguar', 'neutral', IconCircleDashed),
};

export const BANK_LINK_STATE: Record<string, StatusLook> = {
  auto: look('E lidhur', 'success', IconLink),
  confirmed: look('E lidhur', 'success', IconLink),
  unlinked: look('Pa lidhje', 'warning', IconLinkOff),
};

export const COMPARED_WITH: Record<string, string> = {
  proforma: 'Porosia / proforma',
  contract: 'Kontrata',
  stock_receipt: 'Pranimi në Stoku',
  last_price: 'Çmimi i fundit',
  none: 'Pa krahasim',
};

/** "Mbuluar" on the supplier card (6.3): a calculation, never stored. */
export const COVERED: Record<string, StatusLook> = {
  full: look('Mbuluar', 'success', IconCircleCheck),
  part: look('Mbuluar pjesërisht', 'info', IconProgress),
  none: look('E pambuluar', 'neutral', IconCircleDashed),
  contested: look('Kontestuar', 'danger', IconAlertTriangle),
};

/** Document types of Dokumentet (8.11), keyed by the API enum. */
export const DOCUMENT_TYPE: Record<string, string> = {
  CLIENT_INVOICE: 'Faturë klienti',
  BILL: 'Faturë e marrë',
  CREDIT_NOTE: 'Notë kreditore',
  CONTRACT: 'Kontratë',
  ANNEX: 'Aneks',
  BANK_STATEMENT: 'Ekstrakt banke (Excel)',
  KARTELA: 'Kartelë (Excel)',
  LOAN_PLAN: 'Plan amortizimi',
  DUD: 'DUD',
  PAYMENT_PROOF: 'Dëshmi pagese',
  OTHER: 'Tjetër',
};

/** "Sa kohë presin" buckets (8.2): days since the invoice date. One neutral tone. */
export const WAITING_BUCKETS = [
  { key: '0_30', label: '0–30 ditë', maxDays: 30 },
  { key: '31_60', label: '31–60 ditë', maxDays: 60 },
  { key: '61_90', label: '61–90 ditë', maxDays: 90 },
  { key: 'over_90', label: 'Mbi 90 ditë', maxDays: Infinity },
] as const;

/** Read marks next to the fields the assistant filled (7.1). */
export const READ_MARK = { read: 'lexuar', check: 'kontrollo' } as const;
