// The customs screens' Albanian texts and number formats. Numbers the
// Albanian way: a dot for thousands, a comma for decimals.

import type { Tone } from '@/config';
import { formatDate } from '@/utils/formatDate';
import { daysBetween } from './customsMath';
import type {
  CustomsRelease,
  Destination,
  DocumentState,
  IsoDay,
  IsoMoment,
  StepNumber,
} from './types';

const whole = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const money = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 1000 → "1.000" */
export const num = (n: number) => whole.format(n);
/** 1000 → "1.000 copë" */
export const pieces = (n: number) => `${num(n)} copë`;
/** 7390.4 → "7.390,40 €" */
export const eur = (n: number) => `${money.format(n)} €`;
/** 38740 → "38.740 €" (the number card) */
export const eurWhole = (n: number) => `${num(Math.round(n))} €`;
/** 208 → "208 kWp" */
export const kwp = (n: number) => `${oneDecimal.format(n)} kWp`;
/** 0.1 → "10 %" */
export const percent = (rate: number) => `${oneDecimal.format(rate * 100)} %`;

export const todayIso = (): IsoDay => formatDate(new Date(), 'yyyy-MM-dd');

/** "21 nëntor" */
export const dayMonth = (day: IsoDay) =>
  formatDate(day, 'd MMMM').toLowerCase();

/** "mbërriti sot" / "1 ditë në doganë" / "12 ditë në doganë" */
export const stayText = (arrivedOn: IsoDay, today: IsoDay) => {
  const days = Math.max(0, daysBetween(arrivedOn, today));
  return days === 0 ? 'mbërriti sot' : `${days} ditë në doganë`;
};

/** "Mbërriti sot" / "Mbërriti dje, 14 nëntor" / "Mbërriti më 2 nëntor" */
export const arrivedText = (arrivedOn: IsoDay, today: IsoDay) => {
  const days = daysBetween(arrivedOn, today);
  if (days === 0) {
    return 'Mbërriti sot';
  }
  return days === 1
    ? `Mbërriti dje, ${dayMonth(arrivedOn)}`
    : `Mbërriti më ${dayMonth(arrivedOn)}`;
};

/** 1 → "1 produkt", 2 → "2 produkte" */
export const countOf = (n: number, one: string, many: string) =>
  `${num(n)} ${n === 1 ? one : many}`;

/** "CMR" stays; "Certifikata e origjinës" → "certifikata e origjinës". */
export const midSentence = (name: string) =>
  /^[A-ZÇË][a-zçë]/.test(name)
    ? `${name.charAt(0).toLowerCase()}${name.slice(1)}`
    : name;

/** "edhe 6 ditë" / "sot" / "3 ditë vonesë" */
export const daysLeftText = (neededOn: IsoDay, today: IsoDay) => {
  const days = daysBetween(today, neededOn);
  if (days === 0) {
    return 'sot';
  }
  return days > 0 ? `edhe ${days} ditë` : `${-days} ditë vonesë`;
};

/** "sot, 09:05" / "dje, 16:20" / "14 nëntor, 16:20" */
export const momentText = (moment: IsoMoment, today: IsoDay) => {
  const day = formatDate(moment, 'yyyy-MM-dd');
  const time = formatDate(moment, 'HH:mm');
  const days = daysBetween(day, today);
  if (days === 0) {
    return `sot, ${time}`;
  }
  return days === 1 ? `dje, ${time}` : `${dayMonth(day)}, ${time}`;
};

export const STEP_NAMES: Record<StepNumber, string> = {
  1: 'Kërkesa',
  2: 'Aprovimi i stokut',
  3: 'Pagesa e doganës',
  4: 'Lirimi nga dogana',
  5: 'Transporti',
  6: 'Pranimi',
};

/** The six-part progress bar's labels. */
export const STEP_SHORT: Record<StepNumber, string> = {
  1: 'Kërkesa',
  2: 'Aprovimi',
  3: 'Dogana',
  4: 'Lirimi',
  5: 'Transporti',
  6: 'Pranimi',
};

export const STEPS: StepNumber[] = [1, 2, 3, 4, 5, 6];

export const DESTINATIONS: {
  value: Destination;
  label: string;
  hint: string;
}[] = [
  {
    value: 'site',
    label: 'Direkt në terren',
    hint: 'Nga dogana drejt e te projekti. Pa shkarkim në depo, një transport më pak.',
  },
  {
    value: 'main_depot',
    label: 'Depo kryesore',
    hint: 'Hyn në stokun normal, në depon kryesore.',
  },
  {
    value: 'second_depot',
    label: 'Depo alternative',
    hint: 'Hyn në stokun normal, në depon e dytë.',
  },
];

const DEPOT_NAMES: Record<Exclude<Destination, 'site'>, string> = {
  main_depot: 'Depo kryesore',
  second_depot: 'Depo alternative',
};

/** "Projekti A · direkt në terren" / "Depo kryesore" */
export const destinationText = (
  release: Pick<CustomsRelease, 'destination' | 'project'>,
) =>
  release.destination === 'site'
    ? `${release.project?.title ?? 'Projekt'} · direkt në terren`
    : DEPOT_NAMES[release.destination];

/** Who does a step, as the team calls them. */
export const stepOwner = (
  step: StepNumber,
  release: Pick<CustomsRelease, 'destination' | 'receiver' | 'requestedBy'>,
) => {
  switch (step) {
    case 1:
      return release.requestedBy.name;
    case 2:
      // Nobody approves their own request: Besi's goes to an admin.
      return release.requestedBy.managesStock ? 'Admini' : 'Besi';
    case 3:
    case 4:
      return 'Erza';
    case 6:
      return release.destination === 'site'
        ? (release.receiver ?? 'Pranuesi')
        : 'Besi';
    default:
      return 'Besi';
  }
};

/** "Erzës", "Besit", "Rronit": whose turn it is ("radha e …"). */
export const ofPerson = (name: string) =>
  name.endsWith('a') ? `${name.slice(0, -1)}ës` : `${name}t`;

/** "Erzën", "Besin": the one to remind ("Kujtoje …"). */
export const toPerson = (name: string) =>
  name.endsWith('a') ? `${name.slice(0, -1)}ën` : `${name}n`;

/** The chip of an open release: what it waits for, and on whom. */
export const waitingText = (release: CustomsRelease, withOwner = true) => {
  const what: Record<StepNumber, string> = {
    1: 'Pret kërkesën',
    2: 'Pret aprovimin',
    3: 'Pret pagesën e doganës',
    4: 'Pret lirimin nga dogana',
    5: 'Pret transportin',
    6: 'Pret pranimin',
  };
  const text = what[release.currentStep];
  return withOwner
    ? `${text} · ${stepOwner(release.currentStep, release)}`
    : text;
};

export const releaseChip = (
  release: CustomsRelease,
  withOwner = true,
): { label: string; tone: Tone } => {
  switch (release.status) {
    case 'rejected':
      return { label: 'Refuzuar', tone: 'danger' };
    case 'cancelled':
      return { label: 'Anuluar', tone: 'neutral' };
    case 'received':
      return { label: 'Pranuar', tone: 'success' };
    default:
      return { label: waitingText(release, withOwner), tone: 'warning' };
  }
};

export const DOCUMENT_TONE: Record<DocumentState, Tone> = {
  uploaded: 'success',
  missing: 'danger',
  expected: 'warning',
};
