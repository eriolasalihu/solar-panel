import {
  IconAlertTriangle,
  IconBuildingBank,
  IconCheck,
  IconArrowBackUp,
  IconCircleCheck,
  IconClock,
  IconHandStop,
  IconPackage,
  IconTruck,
  IconTruckDelivery,
  IconX,
} from '@tabler/icons-react';
import type { StatusLook } from '@/config/tones';
import type { StockUnit } from '@/interfaces';
import { formatQuantity } from '@/utils/formatQuantity';
import { formatWeekdayDate } from '@/utils/formatDate';
import type {
  MaterialState,
  TransportKind,
  TripPage as Trip,
  TripStatus,
} from './api/transporti';
import {
  formatWeight,
  palletsOf,
  type LoadSummary,
  type Packing,
  type TruckAccess,
  type Unloading,
} from './shared/transporti-load';

// Every word of Transporti in one place (blueprint §3, §2a).

export const TRUCK_ACCESS: Record<TruckAccess, string> = {
  TRAILER: 'Hyn rimorkio (24 t)',
  KAMION: 'Hyn vetëm kamion',
  FURGON: 'Hyn vetëm furgon',
};

export const UNLOADING: Record<Unloading, string> = {
  PIRUN: 'Me pirun / Manitou në objekt',
  VINC: 'Me vinç në objekt',
  KAMION_ME_VINC: 'Kamioni sjell vinçin',
  DORE: 'Me dorë (ngarkesë e vogël)',
};

/** The five kinds of trip (logic board 1). */
export const KIND_LABEL: Record<TransportKind, string> = {
  DOREZIM_NE_OBJEKT: 'Dorëzim në objekt',
  DIREKT_NGA_DOGANA: 'Direkt nga dogana',
  HYRJE_NE_DEPO: 'Hyrje në depo',
  MES_DEPOVE: 'Mes depove',
  KTHIM: 'Kthim në depo',
};

/** "Rimorkio 13,6 m (deri 24 t)" sizes, as Besi picks them. */
export const VEHICLE_SIZE: Record<TruckAccess, string> = {
  FURGON: 'Furgon',
  KAMION: 'Kamion',
  TRAILER: 'Rimorkio',
};

export const TRIP_LOOKS: Record<TripStatus, StatusLook> = {
  PLANIFIKUAR: { label: 'Planifikuar', tone: 'info', icon: IconClock },
  NE_RRUGE: { label: 'Në rrugë', tone: 'accent', icon: IconTruck },
  DOREZUAR: { label: 'Dorëzuar', tone: 'success', icon: IconCircleCheck },
  MBYLLUR: { label: 'Mbyllur', tone: 'neutral', icon: IconCircleCheck },
  ANULUAR: { label: 'Anuluar', tone: 'neutral', icon: IconX },
};

/** The board's «Objekti» column and the plan's checklist. */
export const READY_LOOK: StatusLook = {
  label: 'Gati',
  tone: 'success',
  icon: IconCheck,
};
export const UNCONFIRMED_LOOK: StatusLook = {
  label: 'Pa konfirmim',
  tone: 'warning',
  icon: IconClock,
};
export const CUSTOMS_LOOK: StatusLook = {
  label: 'Pret zhdoganimin',
  tone: 'warning',
  icon: IconBuildingBank,
};
/** "Pret zhdoganimin · 4 ditë" (L2: Besi sees the days at the terminal). */
export const customsLook = (
  waitingSince: string | null | undefined,
  today: string,
): StatusLook =>
  waitingSince
    ? {
        ...CUSTOMS_LOOK,
        label: `${CUSTOMS_LOOK.label} · ${daysSince(waitingSince, today)} ditë`,
      }
    : CUSTOMS_LOOK;
export const DAMAGE_LOOK: StatusLook = {
  label: 'Me dëmtim',
  tone: 'danger',
  icon: IconAlertTriangle,
};

export const SHORT_LOOK: StatusLook = {
  label: 'Me mungesë',
  tone: 'warning',
  icon: IconAlertTriangle,
};

/** A receipt with a remark: «Me dëmtim» when something broke, else
 * «Me mungesë» (only pieces missing). */
export const receiptLook = (
  t: { lines: { damaged: number | null }[] } | { damaged: boolean },
): StatusLook =>
  ('damaged' in t ? t.damaged : t.lines.some((l) => (l.damaged ?? 0) > 0))
    ? DAMAGE_LOOK
    : SHORT_LOOK;

export const REMARK_LOOK: StatusLook = {
  label: 'Me vërejtje',
  tone: 'danger',
  icon: IconAlertTriangle,
};

/** The side states (blueprint §3): «E mbajtur», «E kthyer», late. */
export const HELD_LOOK: StatusLook = {
  label: 'E mbajtur',
  tone: 'warning',
  icon: IconHandStop,
};
export const BOUNCED_LOOK: StatusLook = {
  label: 'E kthyer',
  tone: 'danger',
  icon: IconArrowBackUp,
};
export const LATE_LOOK: StatusLook = {
  label: 'Me vonesë',
  tone: 'danger',
  icon: IconClock,
};

export const WAITING_LOOK: StatusLook = {
  label: 'Pret planin e Besit',
  tone: 'warning',
  icon: IconClock,
};

export const MATERIAL_LOOKS: Record<MaterialState, StatusLook> = {
  COMPLETE: {
    label: 'Komplet',
    tone: 'success',
    icon: IconCircleCheck,
  },
  ON_SITE: { label: 'Në objekt', tone: 'success', icon: IconPackage },
  PROBLEM: {
    label: 'Dëmtim / mungesë',
    tone: 'danger',
    icon: IconAlertTriangle,
  },
  TODAY: { label: 'Vjen sot', tone: 'info', icon: IconTruck },
  ON_ROAD: { label: 'Në rrugë', tone: 'accent', icon: IconTruck },
  ASKED: { label: 'Pret planin', tone: 'warning', icon: IconTruckDelivery },
  TO_SEND: { label: 'Pa u kërkuar', tone: 'neutral', icon: IconClock },
};

/** "07:00–09:00" */
export const windowText = (t: { windowFrom: string; windowTo: string }) =>
  `${t.windowFrom}–${t.windowTo}`;

/** "10 paleta · 11,7 t" (a minimum when a packing is unknown). */
export const loadText = (
  load: { pallets: number; kg: number; incomplete: boolean },
  formatWeight: (kg: number) => string,
) => {
  const parts = [];
  if (load.pallets) {
    parts.push(`${load.pallets} ${load.pallets === 1 ? 'paletë' : 'paleta'}`);
  }
  if (load.kg) parts.push(formatWeight(load.kg));
  const text = parts.join(' · ') || 'Pa paketim';
  return load.incomplete && parts.length ? `të paktën ${text}` : text;
};

/**
 * The maker's handling rules on the phone of the person at the truck (rule
 * 7). General lines read in the panel manuals (blueprint §14) until each
 * product carries the lines of its own manual.
 */
export const HANDLING_LINES = [
  'Pirunët të paktën ¾ e thellësisë së paletës.',
  'Në kamion jo më shumë se dy paleta lart, dhe vetëm kur prodhuesi e lejon.',
  'Paletat të lidhura për platformën.',
  'Për vinç: rrip najloni, kurrë kavo çeliku.',
  'Në objekt: vend i thatë dhe i rrafshët, pa i vënë paletat njëra mbi tjetrën.',
];

/** Rule 3: the storage place as the makers ask (Jinko). */
export const STORAGE_LINE =
  'Vendi i paletave: i thatë dhe i rrafshët, pjerrtësi nën 10°, 30 cm mes kutive.';

/**
 * "1.152 copë · 32 paleta": pieces, and the pallets they take when the
 * product's packing is known.
 */
export const piecesAndPallets = (
  quantity: number,
  unit: StockUnit,
  packing: Packing,
) => {
  const pallets = palletsOf(quantity, packing);
  const pieces = formatQuantity(quantity, unit);
  return pallets && quantity > 0
    ? `${pieces} · ${pallets} ${pallets === 1 ? 'paletë' : 'paleta'}`
    : pieces;
};

/** The day as the driver reads it: "e premte 27.11". */
const shortDay = (day: string) =>
  `${formatWeekdayDate(day).split(',')[0]} ${day.slice(8, 10)}.${day.slice(5, 7)}`;

/**
 * "Mesazhi për shoferin" (board 3): one message by SMS or Viber; the driver
 * has no account in the app.
 */
export const driverMessage = (trip: {
  number: string;
  deliveryNote: string;
  kind?: TransportKind;
  day: string;
  loadAt?: string | null;
  windowFrom: string;
  windowTo: string;
  craneFrom?: string | null;
  craneTo?: string | null;
  customsRelease?: { dud: string | null } | null;
  from: { name: string } | null;
  project: { title: string } | null;
  load: LoadSummary;
  receivers: { fullName: string }[];
}) => {
  const from =
    trip.kind === 'DIREKT_NGA_DOGANA'
      ? 'Dogana'
      : (trip.from?.name ?? 'Depoja kryesore');
  return [
    `ACE Solar · ${trip.number}. ${capital(shortDay(trip.day))}:`,
    `ngarkimi në orën ${trip.loadAt ?? trip.windowFrom} te ${from}, shkarkimi ${trip.windowFrom}–${trip.windowTo} te ${trip.project?.title ?? 'objekti'}.`,
    loadText(trip.load, formatWeight) + '.',
    trip.craneFrom && trip.craneTo
      ? `Vinçi në objekt ${trip.craneFrom}–${trip.craneTo}: paletat ngrihen drejt nga kamioni.`
      : null,
    trip.customsRelease?.dud ? `DUD ${trip.customsRelease.dud}.` : null,
    `Pranuesi${trip.receivers.length ? ` (${trip.receivers.map((r) => r.fullName).join(', ')})` : ''} dhe telefoni i tij janë në fletëdërgesën ${trip.deliveryNote}.`,
  ]
    .filter(Boolean)
    .join(' ');
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "e premte, 27 nëntor" → "E premte, 27 nëntor" */
export const dayTitle = (day: string) => capital(formatWeekdayDate(day));

/** "që sot" / "që dje" / "prej 4 ditësh" (since an ISO time or day). */
export const sinceWords = (iso: string, today: string) => {
  const days = Math.round(
    (Date.parse(`${today}T00:00:00Z`) -
      Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)) /
      86_400_000,
  );
  return days <= 0 ? 'që sot' : days === 1 ? 'që dje' : `prej ${days} ditësh`;
};

/** Euros typed by Besi ("160", "1.180", "160,50") to cents; null if not a number. */
export const eurosToCents = (text: string): number | null => {
  const clean = text
    .trim()
    .replace(/\s|€/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/** Where the trip starts and ends, in words. */
export const routeWords = (t: Trip) => {
  const from =
    t.kind === 'KTHIM'
      ? (t.project?.title ?? 'Objekti')
      : t.kind === 'DIREKT_NGA_DOGANA'
        ? 'Dogana'
        : t.kind === 'HYRJE_NE_DEPO'
          ? (t.fromSupplier?.name ??
            (t.customsRelease ? 'Dogana' : 'Furnitori'))
          : (t.fromSupplier?.name ?? t.from?.name ?? 'Depoja');
  const to =
    t.kind === 'KTHIM' || t.kind === 'HYRJE_NE_DEPO' || t.kind === 'MES_DEPOVE'
      ? (t.to?.name ?? 'Depoja')
      : (t.project?.title ?? 'Objekti');
  return { from, to };
};

/** Whole days from an ISO moment to a day (L2: days at the customs terminal). */
export const daysSince = (iso: string, today: string) =>
  Math.max(
    0,
    Math.round(
      (Date.parse(`${today}T00:00:00Z`) -
        Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)) /
        86_400_000,
    ),
  );
