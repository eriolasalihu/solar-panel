// Transporti: counting the load and the checks of a request (blueprint §5).
// Canonical here; the web keeps a byte-identical copy in
// apps/web/src/features/transporti/shared (npm run transporti:sync-shared
// copies it, shared-copies.spec.ts checks it). Pure: no imports.

export type TruckAccess = 'TRAILER' | 'KAMION' | 'FURGON';
export type Unloading = 'PIRUN' | 'VINC' | 'KAMION_ME_VINC' | 'DORE';

/** A product's packing list. Null fields: not known yet. */
export interface Packing {
  piecesPerPallet: number | null;
  palletWeightKg: number | null;
  palletStackable: boolean | null;
}

export interface LoadLine {
  /** Asked in pallets; null when asked in pieces. */
  pallets: number | null;
  /** Pieces (the product's unit). */
  quantity: number;
  packing: Packing;
}

/**
 * The kinds of vehicle, smallest first: used only while Besi's list
 * ("Automjetet") is empty. A trailer is full at 24 t or 20 pallet places,
 * whichever comes first (rule 1).
 */
export const VEHICLE_KINDS = [
  { key: 'FURGON', label: 'Furgoni i ACE-s', maxKg: 1_200, places: 2 },
  { key: 'KAMION', label: 'Kamion', maxKg: 10_000, places: 8 },
  { key: 'TRAILER', label: 'Rimorkio (trailer)', maxKg: 24_000, places: 20 },
] as const;

export type VehicleKind = (typeof VEHICLE_KINDS)[number]['key'];

const ACCESS_RANK: Record<TruckAccess, number> = {
  FURGON: 0,
  KAMION: 1,
  TRAILER: 2,
};

/** Pieces from pallets (null when the packing is unknown). */
export function piecesOf(pallets: number, packing: Packing): number | null {
  return packing.piecesPerPallet ? pallets * packing.piecesPerPallet : null;
}

/** Pallets a quantity takes, rounded up (null when unknown). */
export function palletsOf(quantity: number, packing: Packing): number | null {
  return packing.piecesPerPallet
    ? Math.ceil(quantity / packing.piecesPerPallet)
    : null;
}

export interface LoadSummary {
  pallets: number;
  /** Pallet places on the truck floor (two stackable pallets share one). */
  places: number;
  kg: number;
  /** Some line has no packing: pallets, places and weight are a minimum. */
  incomplete: boolean;
}

export function loadOf(lines: LoadLine[]): LoadSummary {
  let pallets = 0;
  let places = 0;
  let kg = 0;
  let incomplete = false;
  for (const line of lines) {
    const p = line.pallets ?? palletsOf(line.quantity, line.packing);
    if (p === null) {
      incomplete = true;
      continue;
    }
    pallets += p;
    // On a truck at most two pallets high, and only when the maker allows.
    places += line.packing.palletStackable ? Math.ceil(p / 2) : p;
    if (line.packing.palletWeightKg === null) incomplete = true;
    else kg += p * line.packing.palletWeightKg;
  }
  return { pallets, places, kg, incomplete };
}

export interface VehicleProposal {
  kind: VehicleKind;
  label: string;
  /** How many of them. */
  count: number;
  /** "por me vinç": the site cannot unload by itself. */
  crane: boolean;
}

/**
 * The smallest vehicle that can do it (rule 2), never bigger than the site
 * lets in. Several when one is not enough.
 */
export function proposeVehicle(
  load: LoadSummary,
  access: TruckAccess | null,
  unloading: Unloading | null,
): VehicleProposal {
  const allowed = VEHICLE_KINDS.filter(
    (v) => access === null || ACCESS_RANK[v.key] <= ACCESS_RANK[access],
  );
  const crane = unloading === 'KAMION_ME_VINC';
  const fits = allowed.find(
    (v) => load.kg <= v.maxKg && load.places <= v.places,
  );
  if (fits) return { kind: fits.key, label: fits.label, count: 1, crane };
  // FURGON is always allowed, so there is always a biggest.
  const biggest = allowed[allowed.length - 1] ?? VEHICLE_KINDS[0];
  const count = Math.max(
    1,
    Math.ceil(load.kg / biggest.maxKg),
    Math.ceil(load.places / biggest.places),
  );
  return { kind: biggest.key, label: biggest.label, count, crane };
}

/** One of Besi's vehicles ("Automjetet"). */
export interface Vehicle {
  id: number;
  name: string;
  /** null: ACE's own. */
  carrier: string | null;
  size: TruckAccess;
  maxKg: number;
  palletPlaces: number;
  hasCrane: boolean;
  priceCents: number | null;
  /** ACE's own: the rate per km, in cents (rule 8). */
  ratePerKmCents?: number | null;
}

/**
 * How a vehicle stands for a load (Plani, «Automjeti»):
 * PROPOZIM the smallest that does it (rule 2), MJAFTON another that does,
 * NUK_MJAFTON too small, NUK_HYN bigger than the site lets in,
 * PA_VINC the site cannot unload and it has no crane.
 */
export type VehicleFit =
  'PROPOZIM' | 'MJAFTON' | 'NUK_MJAFTON' | 'NUK_HYN' | 'PA_VINC';

export interface RankedVehicle {
  vehicle: Vehicle;
  fit: VehicleFit;
  /** One line under the card. */
  why: string;
}

const ACCESS_WORDS: Record<TruckAccess, string> = {
  FURGON: 'vetëm furgon',
  KAMION: 'deri kamion',
  TRAILER: 'edhe rimorkio',
};

/**
 * Besi's vehicles for one load, smallest first, the proposal marked: the
 * smallest that carries it, and a crane truck only where the site cannot
 * unload (rule 2).
 */
export function rankVehicles(
  load: LoadSummary,
  vehicles: Vehicle[],
  access: TruckAccess | null,
  unloading: Unloading | null,
): RankedVehicle[] {
  const needsCrane = unloading === 'KAMION_ME_VINC';
  const sorted = [...vehicles].sort(
    (a, b) =>
      a.maxKg - b.maxKg ||
      a.palletPlaces - b.palletPlaces ||
      Number(a.carrier !== null) - Number(b.carrier !== null) ||
      a.id - b.id,
  );
  const ranked = sorted.map((vehicle): RankedVehicle => {
    if (load.kg > vehicle.maxKg || load.places > vehicle.palletPlaces) {
      return {
        vehicle,
        fit: 'NUK_MJAFTON',
        why:
          load.kg > vehicle.maxKg
            ? `Ngarkesa është ${formatWeight(load.kg)}.`
            : `Ngarkesa zë ${load.places} vende paletash.`,
      };
    }
    if (access !== null && ACCESS_RANK[vehicle.size] > ACCESS_RANK[access]) {
      return {
        vehicle,
        fit: 'NUK_HYN',
        why: `Te objekti hyn ${ACCESS_WORDS[access]}.`,
      };
    }
    if (needsCrane && !vehicle.hasCrane) {
      return {
        vehicle,
        fit: 'PA_VINC',
        why: 'Objekti s’ka pajisje: duhet një kamion me vinç.',
      };
    }
    const why = vehicle.hasCrane
      ? needsCrane
        ? 'E shkarkon vetë: objekti s’ka pajisje.'
        : 'E shkarkon vetë. Duhet vetëm kur objekti s’ka pajisje.'
      : unloading === 'VINC'
        ? 'Pa vinç. Mjafton, sepse vinçi i objektit i shkarkon paletat drejt në kulm.'
        : unloading === 'PIRUN'
          ? 'Pa vinç. Mjafton, objekti shkarkon me pirun.'
          : 'Mjafton për këtë ngarkesë.';
    return { vehicle, fit: 'MJAFTON', why };
  });
  const fitting = ranked.filter((r) => r.fit === 'MJAFTON');
  const pick =
    (needsCrane ? undefined : fitting.find((r) => !r.vehicle.hasCrane)) ??
    fitting[0];
  if (pick) pick.fit = 'PROPOZIM';
  return ranked;
}

/** YYYY-MM-DD, n working days (Monday to Friday) before `day`. */
export function workingDaysBefore(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() - 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left -= 1;
  }
  return d.toISOString().slice(0, 10);
}

/** YYYY-MM-DD, n working days after `day` (n = 0: the day itself, moved
 * to Monday when it falls on a weekend). */
export function workingDaysAfter(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  const weekend = () => d.getUTCDay() === 0 || d.getUTCDay() === 6;
  while (weekend()) d.setUTCDate(d.getUTCDate() + 1);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (!weekend()) left -= 1;
  }
  return d.toISOString().slice(0, 10);
}

/**
 * Rule 5: the day a phase runs out of a product. From the later of the
 * phase's start and today, what is still on site (not yet mounted) lasts
 * floor(left / perDay) working days. Without a pace: the phase's start.
 */
export function runsOutDay(input: {
  start: string | null;
  today: string;
  left: number;
  perDay: number | null;
}): string | null {
  const { start, today, left, perDay } = input;
  if (!start) return null;
  const from = start > today ? start : today;
  if (!perDay || perDay <= 0) return start > today ? start : null;
  return workingDaysAfter(from, Math.max(0, Math.floor(left / perDay)));
}

/**
 * «Kur duhet në objekt?» (rule 5): two working days before the phase
 * runs out of material, and that day itself; never a past day. When the
 * phase is already out (or runs out today), the next working day.
 */
export function proposedDates(runsOut: string, today: string): string[] {
  const out = [workingDaysBefore(runsOut, 2), runsOut].filter(
    (d) => d >= today,
  );
  if (!out.length || runsOut <= today) {
    return [workingDaysAfter(today, 1)];
  }
  return [...new Set(out)];
}

/** "€1.180" / "€160" from cents (whole euros, Kosovo style). */
export function formatEuro(cents: number): string {
  const euros = Math.round(cents / 100);
  const sign = euros < 0 ? '−' : '';
  return `${sign}€${String(Math.abs(euros)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export type WarningKey =
  | 'MORE_THAN_NEEDED'
  | 'NOT_ENOUGH_FREE'
  | 'TOO_LATE'
  | 'NO_SITE'
  | 'TOO_MUCH_ON_SITE'
  | 'NO_PACKING'
  | 'TOO_EARLY'
  | 'NO_PERMIT'
  | 'PHASE_STOPS';

/** Rule 5 (proposal): at most about two weeks (ten working days) of work
 * waiting on site. */
export const MAX_WORK_DAYS_ON_SITE = 10;

export interface RequestWarning {
  key: WarningKey;
  /** Refuses the request; the others only warn. */
  blocks: boolean;
  text: string;
}

export interface CheckInput {
  lines: (LoadLine & {
    productName: string;
    /** What the project still needs (null: not in its material list). */
    stillNeeded: number | null;
    /** Free in the depot right now. */
    free: number;
    /** Usable on site already (null: not known). */
    onSite?: number | null;
    /** How much the field phase puts in per working day (null: not known). */
    perDay?: number | null;
  })[];
  /** YYYY-MM-DD */
  neededBy: string;
  /** YYYY-MM-DD */
  today: string;
  site: { maxPalletsOnSite: number | null } | null;
  /** Pallets already standing on site (received, not yet used up). */
  palletsOnSite?: number | null;
  /** Rule 5: the phase it is for, and the day it runs out of material. */
  phase?: { nr: string; runsOut: string | null; product: string | null } | null;
  /** Leja dhe kyçja: a ground site before M2 «Lejohet ndërtimi». */
  permitWarning?: string | null;
}

/** Working days of material on site after this delivery (null: unknown). */
export function workDaysOnSite(line: {
  quantity: number;
  onSite?: number | null;
  perDay?: number | null;
}): number | null {
  if (!line.perDay || line.perDay <= 0) return null;
  return ((line.onSite ?? 0) + line.quantity) / line.perDay;
}

/** The checks shown while the engineer fills the request (step 1). */
export function checkRequest(input: CheckInput): RequestWarning[] {
  const out: RequestWarning[] = [];
  if (!input.site) {
    out.push({
      key: 'NO_SITE',
      blocks: true,
      text: 'Plotësoni një herë «Objekti: si pranohet materiali»: pa të asnjë kamion nuk niset.',
    });
  }
  for (const line of input.lines) {
    if (line.quantity > line.free) {
      out.push({
        key: 'NOT_ENOUGH_FREE',
        blocks: true,
        text: `${line.productName}: në depo janë të lira vetëm ${line.free}.`,
      });
    }
    if (line.stillNeeded !== null && line.quantity > line.stillNeeded) {
      out.push({
        key: 'MORE_THAN_NEEDED',
        blocks: false,
        text: `${line.productName}: projektit i duhen edhe ${Math.max(0, line.stillNeeded)}, po kërkohen ${line.quantity}.`,
      });
    }
    const days = workDaysOnSite(line);
    if (days !== null && days > MAX_WORK_DAYS_ON_SITE) {
      out.push({
        key: 'TOO_EARLY',
        blocks: false,
        text: `${line.productName}: me këtë dërgesë në objekt rrinë rreth ${Math.round(days)} ditë punë, më shumë se dy javë.`,
      });
    }
    if (line.pallets === null && line.packing.piecesPerPallet === null) {
      out.push({
        key: 'NO_PACKING',
        blocks: false,
        text: `${line.productName}: paketimi nuk dihet, pesha dhe paletat nuk numërohen.`,
      });
    }
  }
  if (input.neededBy < input.today) {
    out.push({
      key: 'TOO_LATE',
      blocks: true,
      text: 'Data kur duhet materiali ka kaluar.',
    });
  }
  // Rule 5: the material comes after the phase has run out: work stops.
  const runsOut = input.phase?.runsOut ?? null;
  if (input.phase && runsOut && input.neededBy > runsOut) {
    const what = input.phase.product
      ? `pa ${input.phase.product.toLowerCase()}`
      : 'pa material';
    out.push({
      key: 'PHASE_STOPS',
      blocks: false,
      text: `Arrin pasi faza ${input.phase.nr} mbetet ${what} (${runsOut}). Puna ndalet.`,
    });
  }
  if (input.permitWarning) {
    out.push({ key: 'NO_PERMIT', blocks: false, text: input.permitWarning });
  }
  const max = input.site?.maxPalletsOnSite ?? null;
  if (max !== null) {
    const { pallets } = loadOf(input.lines);
    const already = Math.max(0, input.palletsOnSite ?? 0);
    if (pallets + already > max) {
      out.push({
        key: 'TOO_MUCH_ON_SITE',
        blocks: false,
        text: already
          ? `Në objekt mund të presin ${max} paleta: aty janë rreth ${already}, po vijnë edhe ${pallets}.`
          : `Në objekt mund të presin ${max} paleta, po vijnë ${pallets}.`,
      });
    }
  }
  return out;
}

/** "11,7 t" / "850 kg" */
export function formatWeight(kg: number): string {
  if (kg < 1000) return `${Math.round(kg)} kg`;
  return `${String(Math.round(kg / 100) / 10).replace('.', ',')} t`;
}
