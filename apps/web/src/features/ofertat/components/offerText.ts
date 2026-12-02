import {
  IconAlertTriangle,
  IconBan,
  IconCircleCheck,
  IconCircleDashed,
  IconCircleX,
  IconInfoCircle,
  IconLock,
} from '@tabler/icons-react';
import type { StatusLook, Tone } from '@/config/tones';
import type { ListStatus } from '../api/ofertat';
import type {
  CheckResult,
  DocumentKind,
  Route,
} from '../shared/ofertat-engine';
import type { StockTone } from '../shared/ofertat-offer';
import { fmtDate } from '../shared/ofertat-format';

// The words of the offer pages that the owners may want to change in one
// place (spec 8.0: "Çmimi standard" replaces "Çmimi i Kalkulos"), and the
// looks of results, statuses and stock.

export const WORDS = {
  standardPrice: 'Çmimi standard',
  standardShort: 'Standard',
  discountFromStandard: 'Zbritja nga çmimi standard',
  fromStandard: 'nga çmimi standard',
  standardMargin: (pct: string) => `marzha standarde: ${pct}`,
  standardMarginButton: 'Marzha standarde',
  reserveNote: (pct: string, type: string) =>
    `${pct} e kostos pa rezervë, sipas kufirit për ${type}`,
  /** Phase 3 builds sending and the PDF; the buttons wait for it. */
  laterPhase: 'Dërgimi për miratim dhe PDF-ja shtohen në hapin e ardhshëm.',
} as const;

export const PARTS = [
  { key: 'projekti', no: 1, label: 'Projekti' },
  { key: 'sistemi', no: 2, label: 'Sistemi' },
  { key: 'kostot', no: 3, label: 'Kostot' },
  { key: 'cmimi', no: 4, label: 'Çmimi' },
  { key: 'kushtet', no: 5, label: 'Kushtet' },
] as const;

export const RESULT_LOOKS: Record<CheckResult, StatusLook> = {
  kalon: { label: 'Kalon', tone: 'success', icon: IconCircleCheck },
  verejtje: { label: 'Vërejtje', tone: 'warning', icon: IconInfoCircle },
  deshton: { label: 'Dështon', tone: 'danger', icon: IconCircleX },
  mungon: { label: 'Mungon', tone: 'neutral', icon: IconCircleDashed },
  bllokon: { label: 'Bllokon', tone: 'danger', icon: IconBan },
  mbi_kufi: { label: 'Mbi kufi', tone: 'warning', icon: IconAlertTriangle },
  pa_kufi: { label: 'pa kufi', tone: 'neutral', icon: IconCircleDashed },
};

export const STATUS_LABELS: Record<ListStatus, string> = {
  DRAFT: 'Draft',
  GATI_PER_PDF: 'Gati për PDF',
  E_BLLOKUAR: 'E bllokuar',
  PRET_MIRATIM: 'Pret miratim',
  E_KTHYER: 'E kthyer',
  E_MIRATUAR: 'E miratuar',
  E_DERGUAR: 'E dërguar',
  E_PRANUAR: 'E pranuar',
  E_REFUZUAR: 'E refuzuar',
  E_SKADUAR: 'E skaduar',
  E_ANULUAR: 'E anuluar',
};

export const STATUS_TONES: Record<ListStatus, Tone> = {
  DRAFT: 'info',
  GATI_PER_PDF: 'success',
  E_BLLOKUAR: 'danger',
  PRET_MIRATIM: 'warning',
  E_KTHYER: 'warning',
  E_MIRATUAR: 'success',
  E_DERGUAR: 'primary',
  E_PRANUAR: 'success',
  E_REFUZUAR: 'neutral',
  E_SKADUAR: 'neutral',
  E_ANULUAR: 'neutral',
};

export const ROUTE_LOOKS: Record<
  Route,
  { tone: Tone; title: string; icon: StatusLook['icon'] }
> = {
  shkalla_0: {
    tone: 'success',
    title: 'Gati për dërgim. Të gjitha kontrollet kalojnë.',
    icon: IconCircleCheck,
  },
  shkalla_1: {
    tone: 'warning',
    title: 'Kërkon miratim.',
    icon: IconAlertTriangle,
  },
  shkalla_2: {
    tone: 'warning',
    title: 'Kërkon të dy pronarët.',
    icon: IconAlertTriangle,
  },
  bllokuar: {
    tone: 'danger',
    title:
      'E bllokuar. Projekti teknik duhet rregulluar. Askush nuk e miraton.',
    icon: IconLock,
  },
};

export const STOCK_TONES: Record<StockTone, Tone> = {
  ok: 'success',
  partial: 'warning',
  order: 'danger',
  service: 'neutral',
  lead: 'info',
};

export const COST_SOURCE_TEXT = {
  purchase: 'blerje',
  supplier_quote: 'ofertë furnitori',
  contract: 'kontratë',
  estimate: 'vlerësim',
} as const;

export const BASIS_TEXT = {
  per_panel: 'për panel',
  per_inverter: 'për invertor',
  per_kwp: 'për kWp',
  fixed: 'shumë e plotë',
} as const;

/** What each cost card holds (8.3, part 3). */
export const BUCKET_NOTES = {
  pajisjet: 'panele dhe invertorë',
  konstruksioni: 'konstruksion, kabllo, mbrojtje, monitorim',
  punet: 'montim, transport dhe doganë, projektim',
} as const;

export const DOC_FOR_FIX = {
  statics_report: 'STATICS_REPORT',
  grid_consent: 'GRID_CONSENT',
  soil_study: 'SOIL_STUDY',
} as const;

/** "2026-12-02T12:54:10Z" → "12:54". */
export const clock = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** "sot në 14:20" · "12 Nën në 09:05". */
export const when = (iso: string) => {
  const d = new Date(iso);
  const day = d.toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  return `${day === today ? 'sot' : fmtDate(day, false)} në ${clock(d)}`;
};

/** "442,200" / "442200.5" / "442.200,50" → cents; null when not money. */
export const centsFromText = (raw: string): number | null => {
  const t = raw.trim().replace(/[€\s]/g, '');
  if (!t) return null;
  const normal = /,\d{1,2}$/.test(t)
    ? t.replace(/\./g, '').replace(',', '.')
    : t.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  const [whole, frac = ''] = normal.split('.');
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2));
};

/** A decimal typed with a comma or a point → "12.5"; null when not one. */
export const decFromText = (raw: string): string | null => {
  const t = raw.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(t) ? t : null;
};

/** The written condition when a required document is missing (8.6). Same words as the server's. */
export const DOC_CONDITION_TEXT: Record<DocumentKind, string> = {
  statics_report:
    'çmimi vlen nëse raporti statik e konfirmon mbajtjen e kulmit.',
  grid_consent: 'çmimi vlen nëse pëlqimi për kyçje jepet për fuqinë e ofertës.',
  soil_study: 'çmimi vlen nëse studimi gjeoteknik e konfirmon themelimin.',
};

export const DECISION_LABELS: Record<
  'APPROVED_EXCEPTION' | 'APPROVED_CONDITION' | 'RETURNED',
  { title: string; text: string }
> = {
  APPROVED_EXCEPTION: {
    title: 'Mirato si përjashtim',
    text: 'Oferta del me këtë çmim. Arsyeja ruhet te Gjurmët.',
  },
  APPROVED_CONDITION: {
    title: 'Mirato me kusht',
    text: 'Kushti shtohet në ofertë dhe del në PDF nën «Kusht:».',
  },
  RETURNED: {
    title: 'Kthe për ndryshim',
    text: 'Kthehet te autori me komentin tënd.',
  },
};

export const REFUSAL_OPTIONS = [
  { value: 'CMIMI', label: 'çmimi' },
  { value: 'AFATI', label: 'afati' },
  { value: 'KONKURRENTI', label: 'konkurrenti' },
  { value: 'PROJEKTI_U_ANULUA', label: 'projekti u anulua' },
  { value: 'TJETER', label: 'tjetër' },
] as const;
