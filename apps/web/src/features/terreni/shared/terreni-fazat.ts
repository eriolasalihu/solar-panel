// Fazat dhe përgjegjësit (blueprint v1): one plan per project, every phase
// with one responsible, two dates and a list of what it needs. The status
// of a phase in the plan is worked out here, never typed. Shared, byte for
// byte, with the web app (see shared-files.ts).

import {
  addDays,
  addWorkdays,
  isoWeekday,
  isWorkday,
  type PhaseStatus,
} from './terreni-progress';

export type NeedKind =
  'MATERIAL' | 'DOKUMENT' | 'EKIP' | 'VENDIM' | 'PAGESE' | 'FAZE';

export type NeedState = 'MUNGON' | 'NE_PROCES' | 'GATI';

/** The plan's status of a phase (blueprint §5). */
export type FazaStatus =
  | 'pa_filluar'
  | 'gati'
  | 'nevoje_vonon'
  | 'rrezikon'
  | 'e_bllokuar'
  | 'ne_pune'
  | 'me_vonese'
  | 'kryer'
  | 'nuk_aplikohet';

export type FazaTone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';

export const FAZA_STATUS_LABEL: Record<FazaStatus, string> = {
  pa_filluar: 'Pa filluar',
  gati: 'Gati për nisje',
  nevoje_vonon: 'Nevojë vonon',
  rrezikon: 'Rrezikon nisjen',
  e_bllokuar: 'E bllokuar',
  ne_pune: 'Në punë',
  me_vonese: 'Me vonesë',
  kryer: 'E kryer',
  nuk_aplikohet: 'Nuk aplikohet',
};

export const FAZA_STATUS_TONE: Record<FazaStatus, FazaTone> = {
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

export const NEED_KIND_LABEL: Record<NeedKind, string> = {
  MATERIAL: 'Material',
  DOKUMENT: 'Dokument',
  EKIP: 'Ekip',
  VENDIM: 'Vendim',
  PAGESE: 'Pagesë',
  FAZE: 'Fazë tjetër',
};

export const NEED_STATE_LABEL: Record<NeedState, string> = {
  MUNGON: 'Mungon',
  NE_PROCES: 'Në proces',
  GATI: 'Gati',
};

/** A need is due this many working days before its phase starts. */
export const NEED_DUE_WORKDAYS = 2;
/** From this many working days before the start, needs go to "Sot". */
export const NEED_SOON_WORKDAYS = 7;

/** The n-th workday strictly before `from` (n = 1 -> the previous one). */
export const subtractWorkdays = (
  from: string,
  n: number,
  workdays: number[],
) => {
  const days = workdays.length ? workdays : [1, 2, 3, 4, 5, 6, 7];
  let iso = from;
  let left = Math.max(0, Math.ceil(n));
  while (left > 0) {
    iso = addDays(iso, -1);
    if (days.includes(isoWeekday(iso))) left -= 1;
  }
  return iso;
};

export interface NeedInput {
  state: NeedState;
  /** "Deri kur"; null: NEED_DUE_WORKDAYS before the phase starts. */
  dueDate: string | null;
  expectedDate: string | null;
}

/** The date a need must be ready by (null: no date and no phase start). */
export const needDue = (
  need: Pick<NeedInput, 'dueDate'>,
  planStart: string | null,
  workdays: number[],
): string | null =>
  need.dueDate ??
  (planStart ? subtractWorkdays(planStart, NEED_DUE_WORKDAYS, workdays) : null);

/**
 * Where one need stands against its phase's start:
 * - gati: ready;
 * - ne_kohe: not ready, its date not missed;
 * - vonon: misses its date but is expected before the phase starts;
 * - rrezikon: misses its date and nothing says it arrives before the start.
 */
export type NeedTiming = 'gati' | 'ne_kohe' | 'vonon' | 'rrezikon';

export function needTiming(
  need: NeedInput,
  planStart: string | null,
  today: string,
  workdays: number[],
): NeedTiming {
  if (need.state === 'GATI') return 'gati';
  const due = needDue(need, planStart, workdays);
  if (!due) return 'ne_kohe';
  const late =
    today > due || (need.expectedDate !== null && need.expectedDate > due);
  if (!late) return 'ne_kohe';
  if (
    planStart &&
    need.expectedDate !== null &&
    need.expectedDate < planStart
  ) {
    return 'vonon';
  }
  return 'rrezikon';
}

export interface FazaStatusInput {
  /** The Terreni status of the phase (nuk_aplikohet when switched off). */
  phaseStatus: PhaseStatus;
  planStart: string | null;
  planEnd: string | null;
  needs: NeedInput[];
  /** Every phase this one depends on is done (or does not apply). */
  dependenciesDone: boolean;
  today: string;
  workdays: number[];
}

/** The plan's status of one phase (blueprint §5), worked out each time. */
export function fazaStatus(input: FazaStatusInput): FazaStatus {
  const { phaseStatus, planStart, planEnd, today } = input;
  if (phaseStatus === 'nuk_aplikohet') return 'nuk_aplikohet';
  if (phaseStatus === 'kryer') return 'kryer';
  if (planEnd && today > planEnd) return 'me_vonese';
  if (phaseStatus === 'ne_pune') return 'ne_pune';
  const timings = input.needs.map((n) =>
    needTiming(n, planStart, today, input.workdays),
  );
  const missing = timings.some((t) => t !== 'gati');
  if (planStart && today >= planStart) {
    return missing || !input.dependenciesDone ? 'e_bllokuar' : 'gati';
  }
  if (timings.includes('rrezikon')) return 'rrezikon';
  if (timings.includes('vonon')) return 'nevoje_vonon';
  if (
    !missing &&
    input.dependenciesDone &&
    planStart &&
    today >= subtractWorkdays(planStart, NEED_SOON_WORKDAYS, input.workdays)
  ) {
    return 'gati';
  }
  return 'pa_filluar';
}

/** The state a FAZE need takes from the phase it names. */
export const needStateOfPhase = (status: PhaseStatus): NeedState =>
  status === 'kryer' || status === 'nuk_aplikohet'
    ? 'GATI'
    : status === 'ne_pune'
      ? 'NE_PROCES'
      : 'MUNGON';

// ---------- Template defaults (blueprint §3, §4A; proposals for Rroni) ----------

/** The kind of work a phase is: "Cakto shpejt" names one person per kind. */
export type WorkKind = 'projektim' | 'terren' | 'elektrike' | 'logjistike';

export const WORK_KIND_LABEL: Record<WorkKind, string> = {
  projektim: 'Projektimi dhe oferta',
  terren: 'Matjet dhe punët në terren',
  elektrike: 'Punët elektrike',
  logjistike: 'Materiali dhe transporti',
};

export interface DefaultNeed {
  kind: NeedKind;
  text: string;
  /** Whose kind of work provides it. */
  provider: WorkKind;
  /** FAZE: the phase it waits for. */
  phase?: string;
}

export interface PhaseDefaults {
  /** The usual length in working days. */
  days: number;
  kind: WorkKind;
  needs: DefaultNeed[];
}

const M = (text: string): DefaultNeed => ({
  kind: 'MATERIAL',
  text,
  provider: 'logjistike',
});
const E = (text: string, provider: WorkKind): DefaultNeed => ({
  kind: 'EKIP',
  text,
  provider,
});
const D = (text: string, provider: WorkKind = 'projektim'): DefaultNeed => ({
  kind: 'DOKUMENT',
  text,
  provider,
});
const F = (phase: string, text: string, provider: WorkKind): DefaultNeed => ({
  kind: 'FAZE',
  text,
  provider,
  phase,
});

/**
 * The usual length, kind of work and needs of each phase, per template.
 * Proposals until Rroni confirms them (blueprint §12, questions 9–11).
 */
export const PHASE_DEFAULTS: Record<string, Record<string, PhaseDefaults>> = {
  'toke-v1': {
    P1: {
      days: 5,
      kind: 'projektim',
      needs: [D('Kërkesa dhe vizita e klientit')],
    },
    P2: {
      days: 3,
      kind: 'projektim',
      needs: [F('P1', '1 Projektimi', 'projektim')],
    },
    P3: {
      days: 2,
      kind: 'terren',
      needs: [E('Ekipi dhe makina e testit', 'terren'), D('Plani i parcelës')],
    },
    P4: { days: 3, kind: 'terren', needs: [E('Gjeodeti', 'terren')] },
    P5: {
      days: 10,
      kind: 'projektim',
      needs: [
        F('P3', '3 Pull Out Testi', 'terren'),
        F('P4', '4 Matjet gjeodezike', 'terren'),
      ],
    },
    P6: {
      days: 10,
      kind: 'logjistike',
      needs: [
        D('Lista e materialeve nga projekti'),
        { kind: 'PAGESE', text: 'Avansi i klientit', provider: 'projektim' },
      ],
    },
    P7: {
      days: 3,
      kind: 'terren',
      needs: [
        E('Gjeodeti', 'terren'),
        F('P5', '5 Projektimi i sistemit', 'projektim'),
      ],
    },
    F1: {
      days: 5,
      kind: 'terren',
      needs: [
        M('Kontejneri dhe veglat e punishtes'),
        E('Ekipi i nënkontraktorit', 'projektim'),
        F('P6', '6 Porosia e materialeve', 'logjistike'),
      ],
    },
    F2: {
      days: 10,
      kind: 'terren',
      needs: [
        M('Rrethoja dhe shtyllat në objekt'),
        F('P7', '7 Piketimi nga gjeodeti', 'terren'),
      ],
    },
    F3: {
      days: 20,
      kind: 'terren',
      needs: [
        M('Konstruksioni dhe pilat në objekt'),
        E('Makina për pilat dhe ekipi i nënkontraktorit', 'projektim'),
        F('P7', '7 Piketimi nga gjeodeti', 'terren'),
      ],
    },
    F4: {
      days: 20,
      kind: 'terren',
      needs: [
        M('Panelet në objekt'),
        F('F3', '8.3 Montimi i konstruksionit', 'terren'),
      ],
    },
    F5: {
      days: 5,
      kind: 'elektrike',
      needs: [
        M('Inverterët në objekt'),
        E('Elektricistët e nënkontraktorit', 'elektrike'),
        F('F3', '8.3 Montimi i konstruksionit', 'terren'),
      ],
    },
    F6: {
      days: 8,
      kind: 'terren',
      needs: [
        E('Ekskavatori dhe ekipi për kanale', 'terren'),
        D('Projekti i trasesë së kabllove'),
      ],
    },
    F7: {
      days: 14,
      kind: 'terren',
      needs: [
        M('Kabllot AC për kanal'),
        M('Rërë për shtresat e kanalit'),
        F('F6', '8.6 Hapja e kanaleve', 'terren'),
        E('Ekipi i nënkontraktorit për kanal', 'projektim'),
        D('Projekti i trasesë së kabllove'),
      ],
    },
    F8: {
      days: 2,
      kind: 'elektrike',
      needs: [M('Senzorët'), F('F3', '8.3 Montimi i konstruksionit', 'terren')],
    },
    F9: {
      days: 25,
      kind: 'terren',
      needs: [
        M('Materiali i objektit të trafostacionit'),
        D('Leja dhe projekti i trafostacionit'),
        E('Ekipi i ndërtimit', 'projektim'),
      ],
    },
    F10: {
      days: 8,
      kind: 'elektrike',
      needs: [
        M('Kabllot DC dhe lidhësit MC4'),
        F('F4', '8.4 Montimi i paneleve', 'terren'),
        F('F5', '8.5 Montimi i inverterëve', 'elektrike'),
      ],
    },
    F11: {
      days: 5,
      kind: 'terren',
      needs: [
        E('Ekipi për punët përfundimtare', 'terren'),
        F('F10', '8.10 Lidhjet e kabllove', 'elektrike'),
      ],
    },
    F12: {
      days: 3,
      kind: 'elektrike',
      needs: [
        D('Protokollet e testimit', 'elektrike'),
        {
          kind: 'VENDIM',
          text: 'Data e komisionimit me OSSH-në',
          provider: 'projektim',
        },
        F('F11', '8.11 Punët përfundimtare', 'terren'),
      ],
    },
  },
  'kulm-v1': {
    P1: { days: 2, kind: 'projektim', needs: [] },
    P2: {
      days: 3,
      kind: 'projektim',
      needs: [F('P1', '1 Takimi me klientin', 'projektim')],
    },
    P3: {
      days: 3,
      kind: 'projektim',
      needs: [F('P2', '2 Projekti paraprak', 'projektim')],
    },
    P4: {
      days: 2,
      kind: 'terren',
      needs: [E('Ekipi për matjet e kulmit', 'terren')],
    },
    P5: {
      days: 5,
      kind: 'projektim',
      needs: [F('P4', '4 Matjet finale të kulmit', 'terren')],
    },
    P6: {
      days: 10,
      kind: 'logjistike',
      needs: [
        D('Lista e materialeve nga projekti'),
        { kind: 'PAGESE', text: 'Avansi i klientit', provider: 'projektim' },
      ],
    },
    F1: {
      days: 2,
      kind: 'terren',
      needs: [
        M('Skelat dhe veglat në objekt'),
        F('P6', '6 Porosia dhe dërgimi i materialeve', 'logjistike'),
      ],
    },
    F2: {
      days: 8,
      kind: 'terren',
      needs: [
        M('Konstruksioni i kulmit në objekt'),
        E('Ekipi i montimit', 'projektim'),
      ],
    },
    F3: { days: 3, kind: 'elektrike', needs: [M('Kabllot DC në objekt')] },
    F4: {
      days: 6,
      kind: 'terren',
      needs: [
        M('Panelet në objekt'),
        F('F2', '7.2 Montimi i konstruksionit', 'terren'),
      ],
    },
    F5: {
      days: 3,
      kind: 'elektrike',
      needs: [M('Inverterët në objekt'), E('Elektricistët', 'elektrike')],
    },
    F6: { days: 2, kind: 'terren', needs: [] },
    F7: {
      days: 2,
      kind: 'elektrike',
      needs: [D('Protokollet e testimit', 'elektrike')],
    },
  },
};

/** A phase's defaults; unknown ones: 5 days, by section. */
export const phaseDefaults = (
  templateCode: string,
  code: string,
  section: 'para' | 'terren',
): PhaseDefaults =>
  PHASE_DEFAULTS[templateCode]?.[code] ?? {
    days: 5,
    kind: section === 'para' ? 'projektim' : 'terren',
    needs: [],
  };

/** The first workday on or after `iso`. */
export const onWorkday = (iso: string, workdays: number[]) =>
  isWorkday(iso, workdays.length ? workdays : [1, 2, 3, 4, 5, 6, 7])
    ? iso
    : addWorkdays(iso, 1, workdays);

export interface SchedulePhase {
  code: string;
  dependsOn: string[];
  days: number;
  applicable: boolean;
}

/**
 * Dates forward from the project's start (blueprint §4A.4): each phase
 * starts the workday after every phase it depends on ends, and lasts its
 * usual number of workdays. Phases that do not apply are skipped (and do
 * not hold the others back).
 */
export function schedule(
  phases: SchedulePhase[],
  start: string,
  workdays: number[],
): Record<string, { start: string; end: string }> {
  const out: Record<string, { start: string; end: string }> = {};
  const first = onWorkday(start, workdays);
  for (const p of phases) {
    if (!p.applicable) continue;
    const after = p.dependsOn
      .map((d) => out[d]?.end)
      .filter((d): d is string => !!d)
      .sort();
    const latest = after[after.length - 1];
    const s = latest ? addWorkdays(latest, 1, workdays) : first;
    const end =
      p.days <= 1 ? s : addWorkdays(s, Math.max(1, p.days) - 1, workdays);
    out[p.code] = { start: s, end };
  }
  return out;
}

export interface ImpactPhase {
  code: string;
  nr: string;
  title: string;
  dependsOn: string[];
  planStart: string | null;
  planEnd: string | null;
  /** Done phases never move. */
  done: boolean;
  started: boolean;
}

export interface ImpactRow {
  code: string;
  nr: string;
  title: string;
  planStart: string | null;
  planEnd: string | null;
  newStart: string | null;
  newEnd: string | null;
}

/** Whole calendar days from `a` to `b`. */
const dayDiff = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000,
  );

/**
 * What else moves when one phase's deadline moves (blueprint §4C): every
 * phase that depends on it, directly or not, shifts by the same number of
 * days, unless it is done (a phase in work keeps its start). Returns only
 * the phases that move, in plan order.
 */
export function deadlineImpact(
  phases: ImpactPhase[],
  code: string,
  newEnd: string,
): ImpactRow[] {
  const self = phases.find((p) => p.code === code);
  if (!self?.planEnd) return [];
  const delta = dayDiff(self.planEnd, newEnd);
  if (delta === 0) return [];
  const moved = new Set<string>([code]);
  const out: ImpactRow[] = [];
  for (const p of phases) {
    if (p.code === code || p.done) continue;
    if (!p.dependsOn.some((d) => moved.has(d))) continue;
    if (!p.planStart && !p.planEnd) continue;
    moved.add(p.code);
    out.push({
      code: p.code,
      nr: p.nr,
      title: p.title,
      planStart: p.planStart,
      planEnd: p.planEnd,
      newStart:
        p.planStart && !p.started ? addDays(p.planStart, delta) : p.planStart,
      newEnd: p.planEnd ? addDays(p.planEnd, delta) : null,
    });
  }
  return out;
}

// ---------- The contract (GET /terreni/projects/:id/fazat, /terreni/fazat/me) ----------

export interface FazatPerson {
  id: number;
  fullName: string;
}

/** Where a need's state comes from (blueprint §3, §8). */
export interface NeedSource {
  type: 'transport' | 'customs' | 'file';
  id: number;
  /** "KR-2026-119", "ZHD-0042", "Kontrata.pdf" */
  number: string;
  /** "Në doganë", "Në rrugë", "Planifikuar", "Në objekt"… */
  label: string;
  /** The trip of a planned transport request. */
  tripId: number | null;
  /** Linked by the app (the phase's own transport request), not by hand. */
  auto: boolean;
}

export interface FazaNeedView {
  id: number;
  kind: NeedKind;
  text: string;
  provider: FazatPerson | null;
  /** The stored "Deri kur", or null (then `due` is computed). */
  dueDate: string | null;
  due: string | null;
  expectedDate: string | null;
  state: NeedState;
  timing: NeedTiming;
  sourcePhaseCode: string | null;
  /** The module that tells its state, when linked. */
  source: NeedSource | null;
  doneBy: FazatPerson | null;
  doneAt: string | null;
}

export interface FazaView {
  code: string;
  /** Added by the owner to this project ("+ Shto fazë"): not in Terreni. */
  custom: boolean;
  /** The template's own name, when the owner renamed it. */
  templateTitle: string;
  nr: string;
  title: string;
  section: 'para' | 'terren';
  status: FazaStatus;
  /** The Terreni status underneath. */
  phaseStatus: PhaseStatus;
  responsible: FazatPerson | null;
  /** The pack's text when nobody is named yet ("Inxhinieri"). */
  responsibleText: string | null;
  helper: FazatPerson | null;
  assignedBy: FazatPerson | null;
  assignedAt: string | null;
  seenAt: string | null;
  planStart: string | null;
  planEnd: string | null;
  actualEnd: string | null;
  pct: number;
  /** "16 nga 36 tabela", or null. */
  progressText: string | null;
  dependsOn: { code: string; nr: string; title: string; done: boolean }[];
  /** "Kur quhet e kryer": the phase's results. */
  results: string[];
  needs: FazaNeedView[];
  /** Dates still an estimate from the template ("parashikim"). */
  datesConfirmed: boolean;
  workKind: WorkKind;
  /** "Me këtë ritëm mbaron…": the forecast end of a phase in work. */
  forecastDate: string | null;
  /** The open change request, if any. */
  request: FazaRequestView | null;
  /** The phase may be started now ("Nis fazën"). */
  canStart: boolean;
}

export interface FazaRequestView {
  id: number;
  kind: 'AFAT' | 'PERSON';
  requestedBy: FazatPerson | null;
  oldEnd: string | null;
  newEnd: string | null;
  newUser: FazatPerson | null;
  reason: string;
  impact: ImpactRow[];
  createdAt: string;
}

export interface FazatWarning {
  kind: 'pa_person' | 'radha' | 'mbivendosje';
  tone: 'bad' | 'warn';
  text: string;
}

export interface FazatCan {
  /** Owners: person, helper, dates and needs; decide change requests. */
  editPlan: boolean;
}

export interface FazatPlan {
  projectId: number;
  projectTitle: string;
  /** False until the project's Terreni plan is started (no phases yet). */
  started: boolean;
  today: string;
  me: FazatPerson;
  can: FazatCan;
  phases: FazaView[];
  /** Who can be named on a phase or a need. */
  people: FazatPerson[];
  templateCode: string;
  templateName: string;
  /** "Fillimi i projektit": the day the plan's dates start from. */
  planStart: string | null;
  /** When the owner sent the plan to the team; null: a draft. */
  planSentAt: string | null;
  /** The project's lead ("Drejtuesi i projektit"). */
  lead: FazatPerson | null;
  /** Checks before "Krijo projektin" (blueprint §4A.6). */
  warnings: FazatWarning[];
  /** The plan may need starting at Terreni first (roof projects). */
  needsTerreniStart: boolean;
}

export interface MyFazaItem {
  projectId: number;
  projectTitle: string;
  phase: FazaView;
  /** Named on it and not yet "E pashë". */
  isNew: boolean;
}

export interface MySupplyItem {
  projectId: number;
  projectTitle: string;
  phaseCode: string;
  phaseNr: string;
  phaseTitle: string;
  planStart: string | null;
  need: FazaNeedView;
}

/** For the owners: what waits for their decision ("Pret nga ti"). */
export interface FazaDecisionItem {
  kind: 'kerkese' | 'vonese' | 'pa_pare';
  projectId: number;
  projectTitle: string;
  phaseCode: string;
  phaseNr: string;
  phaseTitle: string;
  person: FazatPerson | null;
  text: string;
  request: FazaRequestView | null;
}

export interface MyFazat {
  today: string;
  phases: MyFazaItem[];
  supplies: MySupplyItem[];
  decisions: FazaDecisionItem[];
}
