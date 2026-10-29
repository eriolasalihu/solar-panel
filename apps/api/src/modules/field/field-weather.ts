import { FieldPhaseKey } from '@prisma/client';
import { FIELD_PHASE_BY_KEY } from './field-process';

// The weather for a site, from Open-Meteo (free, no key): the next 3 days,
// each with the warnings that matter for the phases now running. The
// limits are a starting point, to be confirmed with Rroni.

export const WEATHER_DAYS = 3;

/** Starting limits (to confirm with Rroni). */
export const WEATHER_LIMITS = {
  /** Gusts (m/s) that stop lifting panels and profiles. */
  gustPanels: 12,
  /** Gusts (m/s) that stop every outdoor job. */
  gustAll: 17,
  /** Rain (mm in the day) that stops earth and electrical work. */
  rainMm: 5,
  /** At or below (°C): concrete and wet ground suffer. */
  frostC: 0,
  /** At or above (°C): heat, work early in the morning. */
  heatC: 35,
} as const;

type Kind = 'SUN' | 'CLOUD' | 'FOG' | 'RAIN' | 'SNOW' | 'STORM';

// WMO weather codes → words and a kind (for the icon).
const CODES: [number[], string, Kind][] = [
  [[0], 'Kthjellët', 'SUN'],
  [[1, 2], 'Pjesërisht me re', 'CLOUD'],
  [[3], 'Vranët', 'CLOUD'],
  [[45, 48], 'Mjegull', 'FOG'],
  [[51, 53, 55, 56, 57], 'Shi i imët', 'RAIN'],
  [[61, 63, 80, 81], 'Shi', 'RAIN'],
  [[65, 66, 67, 82], 'Shi i fortë', 'RAIN'],
  [[71, 73, 75, 77, 85, 86], 'Borë', 'SNOW'],
  [[95, 96, 99], 'Stuhi me rrufe', 'STORM'],
];

const describe = (code: number): { label: string; kind: Kind } => {
  const hit = CODES.find(([codes]) => codes.includes(code));
  return hit ? { label: hit[1], kind: hit[2] } : { label: '—', kind: 'CLOUD' };
};

// Which weather hurts which phase (the office phase is indoors).
const OUTDOOR = new Set<FieldPhaseKey>(
  Object.values(FieldPhaseKey).filter((k) => k !== FieldPhaseKey.OFFICE),
);
const WIND_SENSITIVE = new Set<FieldPhaseKey>([
  FieldPhaseKey.STRUCTURE,
  FieldPhaseKey.PANELS,
]);
const RAIN_SENSITIVE = new Set<FieldPhaseKey>([
  FieldPhaseKey.SURVEY,
  FieldPhaseKey.SITE,
  FieldPhaseKey.PILES,
  FieldPhaseKey.TRENCHES,
  FieldPhaseKey.INVERTERS,
  FieldPhaseKey.TESTING,
]);
const FROST_SENSITIVE = new Set<FieldPhaseKey>([
  FieldPhaseKey.PILES,
  FieldPhaseKey.TRENCHES,
]);

export type WarningKind = 'STORM' | 'WIND' | 'RAIN' | 'SNOW' | 'FROST' | 'HEAT';

export interface WeatherWarning {
  level: 'WARNING' | 'DANGER';
  kind: WarningKind;
  /** "Shi 11 mm" */
  title: string;
  /** "Mund të ndalet puna në shtyllat, kanalet." */
  text: string;
}

export interface WeatherDay {
  date: string;
  label: string;
  kind: Kind;
  tMin: number;
  tMax: number;
  rainMm: number;
  rainProb: number | null;
  windMs: number;
  gustMs: number;
  warnings: WeatherWarning[];
}

/** One day of Open-Meteo's "daily" block. */
export interface RawDay {
  date: string;
  code: number;
  tMin: number;
  tMax: number;
  rainMm: number;
  rainProb: number | null;
  windMs: number;
  gustMs: number;
}

const names = (phases: FieldPhaseKey[]) =>
  phases.map((p) => FIELD_PHASE_BY_KEY[p].short.toLowerCase()).join(', ');

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The day's warnings for the phases now running (none without phases). */
export function warningsFor(
  day: RawDay,
  phases: FieldPhaseKey[],
): WeatherWarning[] {
  const out: WeatherWarning[] = [];
  const outdoor = phases.filter((p) => OUTDOOR.has(p));
  if (outdoor.length === 0) return out;
  const { kind } = describe(day.code);
  const gust = Math.round(day.gustMs);
  const add = (
    level: WeatherWarning['level'],
    warning: WarningKind,
    title: string,
    text: string,
  ) => out.push({ level, kind: warning, title, text });

  if (kind === 'STORM') {
    add(
      'DANGER',
      'STORM',
      'Stuhi me rrufe',
      'Asnjë punë në fushë të hapur gjatë stuhisë.',
    );
  }
  if (gust >= WEATHER_LIMITS.gustAll) {
    add(
      'DANGER',
      'WIND',
      `Erë shumë e fortë · ${gust} m/s`,
      'Puna jashtë nuk rekomandohet.',
    );
  } else {
    const wind = outdoor.filter((p) => WIND_SENSITIVE.has(p));
    if (wind.length && gust >= WEATHER_LIMITS.gustPanels) {
      add(
        'WARNING',
        'WIND',
        `Erë e fortë · ${gust} m/s`,
        'Ngritja e paneleve dhe profileve nuk rekomandohet.',
      );
    }
  }
  const rain = outdoor.filter((p) => RAIN_SENSITIVE.has(p));
  if (rain.length && day.rainMm >= WEATHER_LIMITS.rainMm) {
    add(
      'WARNING',
      'RAIN',
      `Shi · ${round1(day.rainMm)} mm`,
      `Mund të ndalet puna në ${names(rain)}.`,
    );
  }
  if (kind === 'SNOW') {
    add('WARNING', 'SNOW', 'Borë', 'Rruga dhe terreni rrëshqasin.');
  }
  const frost = outdoor.filter((p) => FROST_SENSITIVE.has(p));
  if (frost.length && day.tMin <= WEATHER_LIMITS.frostC) {
    add(
      'WARNING',
      'FROST',
      `Ngrică · ${Math.round(day.tMin)}°C`,
      `Kujdes me betonin dhe dheun në ${names(frost)}.`,
    );
  }
  if (day.tMax >= WEATHER_LIMITS.heatC) {
    add(
      'WARNING',
      'HEAT',
      `Nxehtë · ${Math.round(day.tMax)}°C`,
      'Puna herët në mëngjes, ujë dhe pushime në hije.',
    );
  }
  return out;
}

export function toWeatherDay(day: RawDay, phases: FieldPhaseKey[]) {
  const { label, kind } = describe(day.code);
  return {
    date: day.date,
    label,
    kind,
    tMin: Math.round(day.tMin),
    tMax: Math.round(day.tMax),
    rainMm: round1(day.rainMm),
    rainProb: day.rainProb,
    windMs: Math.round(day.windMs),
    gustMs: Math.round(day.gustMs),
    warnings: warningsFor(day, phases),
  } satisfies WeatherDay;
}
