import {
  NEED_KIND_LABEL,
  type FazaNeedView,
  type FazaStatus,
  type FazatPerson,
} from '@/features/terreni/shared/terreni-fazat';
import { shortDay } from './text';

// The colours of the Fazat mocks (canvas «Fazat dhe përgjegjësit»), as
// they are drawn there: navy cards, five tones, three kinds of button.

export const C = {
  navy: '#11213F',
  navyCard: '#1F3765',
  navyText: '#C5D3E8',
  navyLine: '#9EADC6',
  ink: '#112137',
  muted: '#4F6076',
  label: '#5F7087',
  primary: '#1C3867',
  soft: '#F5F7FB',
  line: '#E4E9EF',
  border: '#CFD4D9',
  lineBox: '#EEF2F6',
  dashed: '#8A99AD',
  link: '#234583',
} as const;

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';

export const TONE: Record<Tone, { bg: string; fg: string }> = {
  ok: { bg: '#E0EEE2', fg: '#366D4B' },
  warn: { bg: '#F8EEDA', fg: '#80511B' },
  bad: { bg: '#F6E3DF', fg: '#9B3A2E' },
  info: { bg: '#DFEAF6', fg: '#234583' },
  mute: { bg: '#E8EDF2', fg: '#3F5468' },
};

export type BtnKind = 'pri' | 'sec' | 'off';

export const BTN: Record<BtnKind, { bg: string; fg: string; bd: string }> = {
  pri: { bg: '#1C3867', fg: '#FFFFFF', bd: '#1C3867' },
  sec: { bg: '#FFFFFF', fg: '#112137', bd: '#CFD4D9' },
  off: { bg: '#E4E9EF', fg: '#4F6076', bd: '#E4E9EF' },
};

/** The bar of a row: done, in work, still to come. */
export const BAR = { done: '#7C8DA5', work: '#1C3867', next: '#B9C7D8' };

export const STATUS_TONE: Record<FazaStatus, Tone> = {
  pa_filluar: 'mute',
  gati: 'ok',
  nevoje_vonon: 'warn',
  rrezikon: 'bad',
  e_bllokuar: 'bad',
  ne_pune: 'info',
  me_vonese: 'bad',
  kryer: 'mute',
  nuk_aplikohet: 'mute',
};

// The avatars' colours, one per person (the mocks: Rron, Agon, Besi…).
const AVATAR = [
  '#1C3867',
  '#2E6F8E',
  '#5B4B8A',
  '#7A4E2D',
  '#366D4B',
  '#8E3B5B',
];

export const avatarColor = (p: FazatPerson | null | undefined) =>
  p ? AVATAR[p.id % AVATAR.length] : C.label;

/** "RR" for Rron Rexhepi, "AG" for Agon. */
export const initials = (p: FazatPerson | null | undefined) => {
  if (!p) return '–';
  const [a = '', b = ''] = p.fullName.trim().split(/\s+/);
  return (b ? a.charAt(0) + b.charAt(0) : a.slice(0, 2)).toUpperCase() || '–';
};

export const firstName = (p: FazatPerson | null | undefined) =>
  p ? p.fullName.trim().split(/\s+/)[0] : '';

/** "Rron" → "Rronit", "Besi" → "Besit": whose phase it is. */
export const ofPerson = (p: FazatPerson | null | undefined) => {
  const n = firstName(p);
  if (!n) return '';
  return /[aeiouëy]$/i.test(n) ? `${n}t` : `${n}it`;
};

/** "Rroni", "Agoni", "Besi": the person as the subject of a sentence. */
export const subject = (p: FazatPerson | null | undefined) => {
  const n = firstName(p);
  if (!n) return '';
  return /[aeiouëy]$/i.test(n) ? n : `${n}i`;
};

/** "nga Rroni" or "nga ti". */
export const fromWho = (
  p: FazatPerson | null | undefined,
  meId: number,
): string => (!p ? 'pa emër' : p.id === meId ? 'nga ti' : `nga ${subject(p)}`);

export const needKindCaps = (n: FazaNeedView) =>
  NEED_KIND_LABEL[n.kind].toUpperCase();

/** The chip of a need: its state, or how late it runs. */
export const needChip = (n: FazaNeedView): { label: string; tone: Tone } => {
  // A linked module names the state: "Në doganë", "Në rrugë", "Në objekt".
  const src = n.source?.label;
  if (src && n.state === 'GATI') return { label: src, tone: 'ok' };
  if (src && n.timing !== 'gati') {
    const tone: Tone =
      n.timing === 'rrezikon' ? 'bad' : n.timing === 'vonon' ? 'warn' : 'info';
    return {
      label:
        n.expectedDate && n.timing !== 'ne_kohe'
          ? `Vjen ${shortDay(n.expectedDate)}`
          : src,
      tone,
    };
  }
  if (n.state === 'GATI') {
    return {
      label:
        n.kind === 'MATERIAL'
          ? 'Në objekt'
          : n.kind === 'DOKUMENT'
            ? 'Ngarkuar'
            : n.kind === 'EKIP'
              ? 'Konfirmuar'
              : n.kind === 'FAZE'
                ? 'Kryer'
                : 'Gati',
      tone: 'ok',
    };
  }
  if (n.timing === 'rrezikon') {
    return {
      label: n.expectedDate ? `Vjen ${shortDay(n.expectedDate)}` : 'Vonon',
      tone: 'bad',
    };
  }
  if (n.timing === 'vonon') {
    return {
      label: n.expectedDate ? `Vjen ${shortDay(n.expectedDate)}` : 'Vonon',
      tone: 'warn',
    };
  }
  if (n.state === 'NE_PROCES') {
    return {
      label: n.expectedDate ? `Vjen ${shortDay(n.expectedDate)}` : 'Në proces',
      tone: 'info',
    };
  }
  return { label: 'Mungon', tone: 'mute' };
};

/** The mocks' typeface (the app already loads Plus Jakarta Sans). */
export const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";
