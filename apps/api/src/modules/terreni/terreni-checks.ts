import { formatDay } from './shared/terreni-blueprint';
import {
  addDays,
  fmtQty,
  round2,
  type Violation,
} from './shared/terreni-progress';
import type {
  AutoCheck,
  AutoCheckCode,
  LineCorrectionInput,
  ProblemLevelCode,
  QueueGroup,
  QueueTone,
} from './shared/terreni-types';
import { unitDisplay, type UnitKind } from './shared/terreni-units';

/*
 * The six automatic checks of a field report (docs/terreni-raporti/SPEC.md
 * §5.1). Pure: the service loads what they need (the engine's verdict on
 * the lines, the accepted units of earlier reports, the last 7 days, the
 * reporter's previous report) and stores the result on the report.
 *
 *   sasia  block  a quantity above the target of its phase / sub-phase
 *   radha  block  a step ahead of the one before (and the phase's own rules)
 *   vendi  warn   a unit already accepted in another report
 *   fotot  warn   a quantity sub-phase without a photo, a photo of another day
 *   ritmi  warn   above 2× the 7-day average, or a copy of the previous report
 *   koha   warn   sent after the deadline, or for an earlier day
 *
 * `block` is what the engine already refuses at approval unless an engineer
 * gives a reason; a line that carries one shows as a `warn` with it.
 */

/** "15:42" and the day, in the project's timezone. */
export const localClock = (at: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
};

/**
 * Sent on the work day itself, by the project's deadline (SPEC §5.1 koha).
 * "HH:mm" strings compare correctly as text.
 */
export const sentOnTime = (
  submittedAt: Date,
  reportDate: string,
  deadline: string,
  timeZone: string,
) => {
  const at = localClock(submittedAt, timeZone);
  return {
    onTime: at.day === reportDate && at.time <= deadline,
    time: at.time,
  };
};

export const CHECK_ORDER: AutoCheckCode[] = [
  'vendi',
  'sasia',
  'radha',
  'fotot',
  'ritmi',
  'koha',
];

export interface CheckLine {
  id: number;
  /** null = a quantity on the phase itself. */
  stepCode: string | null;
  /** What the reporter sent (the checks judge the report as sent). */
  qty: number;
  checkDone: boolean;
  units: string[];
}

export interface CheckStep {
  /** "8.10.2" (the phase's nr for a phase-level line). */
  nr: string;
  /** "inverterë", "m". */
  unitWord: string | null;
  unitKind: UnitKind | null;
}

export interface CheckInput {
  reportDate: string;
  /** Sent: the day and "HH:mm" in the project's timezone. */
  sentDay: string;
  sentTime: string;
  /** "17:00" */
  deadline: string;
  isNoWork: boolean;
  note: string | null;
  lines: CheckLine[];
  /** By step code ("" for the phase itself). */
  steps: Record<string, CheckStep>;
  /** Declared photos: the sub-phase they show and the day they were taken. */
  photos: { stepCode: string | null; takenDay: string | null }[];
  /** The engine on the lines against the phase as it stands (caps, order). */
  violations: Violation[];
  /** Cap / order rules a line passes with an engineer's reason. */
  overridden: { violation: Violation; reason: string }[];
  /** Units accepted by approved reports of the phase (not this one). */
  accepted: { reportNo: number; stepCode: string | null; units: string[] }[];
  /** Accepted quantities of the phase in the 7 days before the work day. */
  recent: { date: string; stepCode: string | null; qty: number }[];
  /** The reporter's previous report on the phase. */
  previous: {
    reportNo: number;
    note: string | null;
    lines: { stepCode: string | null; qty: number; units: string[] }[];
  } | null;
}

const key = (stepCode: string | null) => stepCode ?? '';

const unitsText = (units: string[], kind: UnitKind | null) =>
  units.map((u) => (kind ? unitDisplay(kind, u) : u)).join(', ');

const ok = (code: AutoCheckCode, message: string): AutoCheck => ({
  code,
  level: 'ok',
  message,
});

/** The quantity lines of the report (a ticked check step is not one). */
const quantityLines = (input: CheckInput) =>
  input.lines.filter((l) => l.qty > 0);

function sasia(input: CheckInput): AutoCheck {
  const open = input.violations.filter((v) => v.code === 'CAP');
  const passed = input.overridden.filter((o) => o.violation.code === 'CAP');
  if (open.length) {
    return {
      code: 'sasia',
      level: 'block',
      message: `Sasia kalon objektivin e fazës. ${open.map((v) => v.message).join(' ')}`,
      detail: { stepCodes: open.map((v) => v.stepCode) },
    };
  }
  if (passed.length) {
    return {
      code: 'sasia',
      level: 'warn',
      message: `Sasia kalon objektivin, e lejuar me arsye: ${passed.map((o) => o.reason).join('; ')}.`,
      detail: {
        overridden: true,
        stepCodes: passed.map((o) => o.violation.stepCode),
      },
    };
  }
  return ok(
    'sasia',
    quantityLines(input).length > 1
      ? 'Brenda objektivit në të gjitha nënfazat.'
      : 'Brenda objektivit të fazës.',
  );
}

function radha(input: CheckInput): AutoCheck {
  const open = input.violations.filter((v) => v.code !== 'CAP');
  const passed = input.overridden.filter((o) => o.violation.code !== 'CAP');
  if (open.length) {
    return {
      code: 'radha',
      level: 'block',
      message: open.map((v) => v.message).join(' '),
      detail: { stepCodes: open.map((v) => v.stepCode) },
    };
  }
  if (passed.length) {
    return {
      code: 'radha',
      level: 'warn',
      message: `Radha e punës e lejuar me arsye: ${passed.map((o) => o.reason).join('; ')}.`,
      detail: { overridden: true },
    };
  }
  return ok('radha', 'Asnjë hap nuk del para të mëparshmit.');
}

/**
 * vendi: a unit this report names was already accepted on the same
 * sub-phase by an approved report. Proposes accepting the line without
 * those units when the line is counted one per unit (3 inverters = 3).
 */
function vendi(input: CheckInput): AutoCheck {
  const acceptedBy = new Map<string, number[]>();
  for (const a of input.accepted) {
    for (const u of a.units) {
      const k = `${key(a.stepCode)}|${u}`;
      const list = acceptedBy.get(k) ?? [];
      if (!list.includes(a.reportNo)) list.push(a.reportNo);
      acceptedBy.set(k, list);
    }
  }
  const repeated: {
    stepCode: string | null;
    units: string[];
    reportNos: number[];
  }[] = [];
  const proposals: (LineCorrectionInput & { stepCode: string | null })[] = [];
  for (const line of input.lines) {
    const hits = line.units.filter((u) =>
      acceptedBy.has(`${key(line.stepCode)}|${u}`),
    );
    if (!hits.length) continue;
    const nos = [
      ...new Set(
        hits.flatMap((u) => acceptedBy.get(`${key(line.stepCode)}|${u}`)!),
      ),
    ].sort((a, b) => a - b);
    const entry = repeated.find((r) => r.stepCode === line.stepCode);
    if (entry) {
      entry.units.push(...hits.filter((u) => !entry.units.includes(u)));
      entry.reportNos = [...new Set([...entry.reportNos, ...nos])].sort(
        (a, b) => a - b,
      );
    } else {
      repeated.push({
        stepCode: line.stepCode,
        units: [...hits],
        reportNos: nos,
      });
    }
    if (line.qty === line.units.length) {
      const kept = line.units.filter((u) => !hits.includes(u));
      const step = input.steps[key(line.stepCode)];
      proposals.push({
        lineId: line.id,
        stepCode: line.stepCode,
        qtyAccepted: kept.length,
        units: kept,
        reason: `${unitsText(hits, step?.unitKind ?? null)} ${hits.length === 1 ? 'ishte pranuar' : 'ishin pranuar'} më parë te raporti nr. ${nos.join(', ')}.`,
      });
    }
  }
  if (!repeated.length) {
    return ok(
      'vendi',
      input.lines.some((l) => l.units.length)
        ? 'Asnjë njësi nuk është pranuar më parë.'
        : 'Raporti nuk emërton njësi.',
    );
  }
  const message = repeated
    .map((r) => {
      const step = input.steps[key(r.stepCode)];
      const many = r.units.length > 1;
      return `${unitsText(r.units, step?.unitKind ?? null)} (${step?.nr ?? 'faza'}) ${many ? 'janë pranuar' : 'është pranuar'} më parë te raporti nr. ${r.reportNos.join(', ')}.`;
    })
    .join(' ');
  return {
    code: 'vendi',
    level: 'warn',
    message,
    detail: { repeated, proposals },
  };
}

/** fotot: one photo per quantity sub-phase (§10 nr. 9), from the work day. */
function fotot(input: CheckInput): AutoCheck {
  const needed = [...new Set(quantityLines(input).map((l) => key(l.stepCode)))];
  const total = input.photos.length;
  const missing: string[] = [];
  if (input.photos.some((p) => p.stepCode !== null)) {
    for (const code of needed) {
      if (!input.photos.some((p) => key(p.stepCode) === code)) {
        missing.push(input.steps[code]?.nr ?? code);
      }
    }
  } else if (total < needed.length) {
    missing.push(
      ...needed.slice(total).map((code) => input.steps[code]?.nr ?? code),
    );
  }
  const otherDay = input.photos.filter(
    (p) => p.takenDay !== null && p.takenDay !== input.reportDate,
  ).length;
  const problems: string[] = [];
  if (missing.length) problems.push(`Mungon fotoja për ${missing.join(', ')}.`);
  if (otherDay) {
    problems.push(
      otherDay === 1
        ? 'Fotoja nuk është bërë në ditën e punës.'
        : `${otherDay} foto nuk janë bërë në ditën e punës.`,
    );
  }
  if (problems.length) {
    return {
      code: 'fotot',
      level: 'warn',
      message: problems.join(' '),
      detail: { missing, otherDay },
    };
  }
  if (!needed.length) return ok('fotot', `${total} foto.`);
  const dated = input.photos.every((p) => p.takenDay !== null);
  return ok(
    'fotot',
    `${total} foto, ${needed.length === 1 ? 'kërkohet 1' : `kërkohen ${needed.length}`}.${dated && total ? ' Të gjitha nga dita e punës.' : ''}`,
  );
}

const sameLines = (
  a: { stepCode: string | null; qty: number; units: string[] }[],
  b: { stepCode: string | null; qty: number; units: string[] }[],
) => {
  const norm = (lines: typeof a) =>
    lines
      .map(
        (l) =>
          `${key(l.stepCode)}|${round2(l.qty)}|${[...l.units].sort().join(',')}`,
      )
      .sort()
      .join(';');
  return a.length > 0 && norm(a) === norm(b);
};

/** ritmi: above 2× the 7-day average, or the previous report again. */
function ritmi(input: CheckInput): AutoCheck {
  const lines = quantityLines(input);
  if (
    input.previous &&
    sameLines(
      lines.map((l) => ({ stepCode: l.stepCode, qty: l.qty, units: l.units })),
      input.previous.lines,
    ) &&
    (input.note?.trim() ?? '') === (input.previous.note?.trim() ?? '')
  ) {
    return {
      code: 'ritmi',
      level: 'warn',
      message: `I njëjtë me raportin nr. ${input.previous.reportNo}.`,
      detail: { sameAs: input.previous.reportNo },
    };
  }
  const from = addDays(input.reportDate, -7);
  const window = input.recent.filter(
    (r) => r.date >= from && r.date < input.reportDate,
  );
  const fast: string[] = [];
  let shown: { qty: number; avg: number; unit: string | null } | null = null;
  const byStep = new Map<string, number>();
  for (const l of lines) {
    byStep.set(
      key(l.stepCode),
      round2((byStep.get(key(l.stepCode)) ?? 0) + l.qty),
    );
  }
  for (const [code, qty] of byStep) {
    const rows = window.filter((r) => key(r.stepCode) === code);
    if (!rows.length) continue;
    const days = new Set(rows.map((r) => r.date)).size;
    const avg = round2(rows.reduce((n, r) => n + r.qty, 0) / days);
    if (avg <= 0) continue;
    const step = input.steps[code];
    shown ??= { qty, avg, unit: step?.unitWord ?? null };
    if (qty > 2 * avg) {
      const times = Math.round((qty / avg) * 10) / 10;
      fast.push(
        `${step?.nr ? `${step.nr}: s` : 'S'}asia është ${fmtQty(times)}× mesatarja e 7 ditëve.`,
      );
    }
  }
  if (fast.length) {
    return { code: 'ritmi', level: 'warn', message: fast.join(' ') };
  }
  if (shown) {
    return ok(
      'ritmi',
      `${fmtQty(shown.qty)}${shown.unit ? ` ${shown.unit}` : ''} në ditë, mesatarja deri tani ${fmtQty(shown.avg)}.`,
    );
  }
  return ok('ritmi', 'Pa ditë të mëparshme për ta krahasuar.');
}

/** koha: sent the same day by the deadline. */
function koha(input: CheckInput): AutoCheck {
  if (input.sentDay > input.reportDate) {
    return {
      code: 'koha',
      level: 'warn',
      message: `Për ditën ${formatDay(input.reportDate)}, dërguar ${formatDay(input.sentDay)} ${input.sentTime}.`,
    };
  }
  if (input.sentTime > input.deadline) {
    return {
      code: 'koha',
      level: 'warn',
      message: `Dërguar pas afatit ${input.deadline} (${input.sentTime}).`,
    };
  }
  return ok(
    'koha',
    `Dërguar ${input.sentTime}, para afatit ${input.deadline}.`,
  );
}

/** The six checks, in the spec's order. */
export function computeChecks(input: CheckInput): AutoCheck[] {
  if (input.isNoWork) {
    const none = 'Ditë pa punë.';
    return [
      ok('vendi', none),
      ok('sasia', none),
      ok('radha', none),
      ok('fotot', none),
      ok('ritmi', none),
      koha(input),
    ];
  }
  return [
    vendi(input),
    sasia(input),
    radha(input),
    fotot(input),
    ritmi(input),
    koha(input),
  ];
}

// ---------- The review queue (SPEC §5.3) ----------

export const QUEUE_GROUP_ORDER: QueueGroup[] = ['ndalon', 'shiko', 'gati'];

/**
 * Which heading a waiting report goes under and the short reason the row
 * shows: a problem that stops work first, then any check at block or
 * warn, then the rest. Reports from before v2 keep no checks: "gati".
 */
export function queueGroup(report: {
  problemLevel: ProblemLevelCode;
  isNoWork: boolean;
  checks: AutoCheck[] | null;
}): { group: QueueGroup; reason: string; tone: QueueTone } {
  if (report.problemLevel === 'blocking') {
    return { group: 'ndalon', reason: 'Problem që ndalon punën', tone: 'bad' };
  }
  const failed = (report.checks ?? []).filter((c) => c.level !== 'ok');
  const blocks = failed.filter((c) => c.level === 'block').length;
  if (blocks) {
    return {
      group: 'shiko',
      tone: 'warn',
      reason:
        blocks === 1
          ? '1 pikë ndalon miratimin'
          : `${blocks} pika ndalojnë miratimin`,
    };
  }
  if (failed.length === 1 && failed[0]!.code === 'koha') {
    const late = /^Dërguar pas afatit \d{1,2}:\d{2}/.exec(failed[0]!.message);
    return {
      group: 'shiko',
      tone: 'warn',
      reason: late ? late[0] : 'Dërguar për një ditë të kaluar',
    };
  }
  if (failed.length) {
    return {
      group: 'shiko',
      tone: 'warn',
      reason:
        failed.length === 1
          ? "1 pikë për t'u parë"
          : `${failed.length} pika për t'u parë`,
    };
  }
  if (report.isNoWork) {
    return { group: 'gati', reason: 'Ditë pa punë', tone: 'none' };
  }
  if (!report.checks?.length) {
    return { group: 'gati', reason: 'Pa kontroll automatik', tone: 'none' };
  }
  return {
    group: 'gati',
    tone: 'good',
    reason: `Të ${report.checks.length} kontrollet në rregull`,
  };
}
