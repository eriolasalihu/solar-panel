import type {
  FormUnitSet,
  NoWorkReasonCode,
  ProblemLevelCode,
  ReportView,
} from '@/features/terreni/shared';
import { stepTag } from '@/features/terreni/shared';

// The words and the arithmetic of the report form v2 (SPEC §6.4, canvas
// pp. 5–6). Pure, so the form, its tests and the summary say the same.

/** Section titles, as the canvas numbers them. */
export const FORM_SECTIONS = {
  work: '1 · Çka u punua sot',
  photos: '2 · Fotot',
  note: '3 · Shënim dhe probleme',
} as const;

export const NO_WORK_LINK = 'Sot nuk u punua? Shëno ditë pa punë →';

export const PROBLEM_LEVELS: {
  value: ProblemLevelCode;
  label: string;
  lead: string;
  rest: string;
}[] = [
  {
    value: 'none',
    label: 'Pa problem',
    lead: 'Pa problem:',
    rest: 'puna vazhdon normalisht.',
  },
  {
    value: 'note',
    label: 'Vërejtje',
    lead: 'Vërejtje:',
    rest: 'puna vazhdon. Inxhinieri e sheh kur të shqyrtojë raportin.',
  },
  {
    value: 'blocking',
    label: 'Ndalon punën',
    lead: 'Ndalon punën:',
    rest: 'inxhinieri njoftohet menjëherë. Shkruaj çfarë ndodhi dhe shto një foto.',
  },
];

export const NO_WORK_REASONS: { value: NoWorkReasonCode; label: string }[] = [
  { value: 'shi', label: 'Shi / mot i keq' },
  { value: 'material', label: 'Mungon materiali' },
  { value: 'ekipi', label: 'Mungon ekipi' },
  { value: 'vendim', label: 'Pritet një vendim' },
  { value: 'tjeter', label: 'Tjetër' },
];

/**
 * A sub-phase is counted by tapping when the grid shows the very thing it
 * counts (inverters, tables, roof fields, strings). Metres along the
 * trench or panels on a table keep a number, with the place beside it.
 */
export const countsTaps = (set: FormUnitSet | null, unitCode: string | null) =>
  Boolean(set && unitCode && set.noun === unitCode);

/**
 * A unit card's numbers: "deri tani 6 nga 13", "pas këtij raporti 9 nga
 * 13". Work approved before units were named counts too (`doneQty`), so
 * the numbers agree with the phase even where the grid cannot mark it.
 */
export const unitProgress = (
  set: FormUnitSet,
  picked: string[],
  doneQty = 0,
) => {
  const accepted = new Set(set.accepted);
  const today = picked.filter(
    (u) => !accepted.has(u) && set.labels.includes(u),
  ).length;
  const before = Math.max(accepted.size, Math.round(doneQty));
  return { before, after: before + today, total: set.labels.length, today };
};

/**
 * The phase line under the header: units done in every quantity
 * sub-phase of the phase ("Inverterë të lidhur plotësisht (AC + DC): 4 → 7
 * nga 13"). Null when the sub-phases do not count the same units.
 */
export const completeLine = (
  phaseCode: string,
  sets: { set: FormUnitSet; picked: string[] }[],
) => {
  if (sets.length < 2) return null;
  const kind = sets[0]!.set.kind;
  const total = sets[0]!.set.labels.length;
  if (sets.some((s) => s.set.kind !== kind || s.set.labels.length !== total)) {
    return null;
  }
  const done = (withToday: boolean) =>
    sets[0]!.set.labels.filter((u) =>
      sets.every(
        (s) =>
          s.set.accepted.includes(u) || (withToday && s.picked.includes(u)),
      ),
    ).length;
  const noun = sets[0]!.set.noun;
  const subject =
    phaseCode === 'F10' && kind === 'inverter'
      ? 'Inverterë të lidhur plotësisht (AC + DC)'
      : `${noun.charAt(0).toUpperCase()}${noun.slice(1)} të kryer në të gjitha nënfazat`;
  return { subject, before: done(false), after: done(true), total };
};

/** One quantity of the summary: "8.10.1 +3", "8.3.1 +40 pila". */
export interface SummaryPart {
  nr: string;
  qty: number;
  /** Only for counted-by-number lines ("pila", "m"). */
  unit?: string | null;
  /** The sub-phase title: "AC" in it reads "+3 AC" (canvas p. 5–6). */
  title?: string | null;
}

const fmt = (n: number) =>
  Number.isInteger(n)
    ? String(n)
    : n.toFixed(2).replace(/0+$/, '').replace('.', ',');

/** "PO DËRGON" — "8.10.1 +3 · 8.10.2 +3 · 4 foto · 6 punëtorë". */
export const summaryLine = ({
  parts,
  checks,
  photos,
  crew,
  noWork,
}: {
  parts: SummaryPart[];
  checks: string[];
  photos: number;
  crew: number | null;
  noWork: string | null;
}) => {
  const crewText =
    crew === null ? null : crew === 1 ? '1 punëtor' : `${crew} punëtorë`;
  if (noWork) {
    return [`Ditë pa punë: ${noWork}`, crewText].filter(Boolean).join(' · ');
  }
  const items = [
    ...parts.map((p) => {
      const tag = stepTag(p.title);
      if (tag) return `+${fmt(p.qty)} ${tag}${p.unit ? ` ${p.unit}` : ''}`;
      return `${p.nr} +${fmt(p.qty)}${p.unit ? ` ${p.unit}` : ''}`;
    }),
    ...checks.map((nr) => `${nr} ✓`),
    `${photos} foto`,
    crewText,
  ].filter(Boolean);
  return items.join(' · ');
};

/** What the phone checks before sending (the server checks again). */
export interface FormIssue {
  /** Where the eye should go: a step code, 'work', 'photos', 'problem', 'noWork'. */
  at: string;
  message: string;
}

export const formIssues = ({
  noWork,
  noWorkReason,
  hasWork,
  stepsWithWork,
  photosByStep,
  photos,
  minPhotos,
  level,
  problemText,
  date,
  today,
}: {
  noWork: boolean;
  noWorkReason: NoWorkReasonCode | null;
  hasWork: boolean;
  /** The quantity sub-phases with work today: code and nr. */
  stepsWithWork: { code: string; nr: string }[];
  photosByStep: Record<string, number>;
  photos: number;
  minPhotos: number;
  level: ProblemLevelCode;
  problemText: string;
  date: string | null;
  today: string;
}): FormIssue[] => {
  const out: FormIssue[] = [];
  if (!date) out.push({ at: 'date', message: 'Zgjidh ditën e punës.' });
  else if (date > today) {
    out.push({
      at: 'date',
      message: 'Dita e punës nuk mund të jetë në të ardhmen.',
    });
  }
  if (noWork) {
    if (!noWorkReason) {
      out.push({ at: 'noWork', message: 'Zgjidh pse nuk u punua sot.' });
    }
    return out;
  }
  if (!hasWork) {
    out.push({
      at: 'work',
      message:
        'Prek të paktën një njësi, shëno një sasi ose një nënfazë të kryer.',
    });
  }
  for (const s of stepsWithWork) {
    if (!photosByStep[s.code]) {
      out.push({ at: s.code, message: `Shto të paktën 1 foto për ${s.nr}.` });
    }
  }
  if (hasWork && photos < minPhotos) {
    out.push({
      at: 'photos',
      message:
        minPhotos === 1
          ? 'Shto të paktën një foto nga vendi i punës.'
          : `Shto të paktën ${minPhotos} foto për këtë fazë.`,
    });
  }
  if (level === 'blocking') {
    if (!problemText.trim()) {
      out.push({ at: 'problem', message: 'Shkruaj çfarë e ndalon punën.' });
    }
    if (photos < 1) {
      out.push({ at: 'problem', message: 'Shto një foto të problemit.' });
    }
  }
  if (level === 'note' && !problemText.trim()) {
    out.push({ at: 'problem', message: 'Shkruaj vërejtjen.' });
  }
  return out;
};

/** The line under the summary when nothing is missing. */
export const READY_LINE = 'Sasitë janë brenda objektivit dhe fotot mjaftojnë.';

/**
 * "Korrigjo raportin": the returned report's work, to start the new one
 * from (SPEC §6.5). Photos are not carried: they are taken again.
 */
export const correctionPrefill = (report: ReportView) => {
  const picks: Record<string, string[]> = {};
  const qty: Record<string, number> = {};
  const checks: Record<string, boolean> = {};
  for (const line of report.lines) {
    const key = line.stepCode ?? '';
    if (line.checkDone) {
      if (line.stepCode) checks[line.stepCode] = true;
    } else if (line.unitLabels?.length) {
      picks[key] = [...(picks[key] ?? []), ...line.unitLabels];
    } else if (line.qtyDelta > 0) {
      qty[key] = (qty[key] ?? 0) + line.qtyDelta;
    }
  }
  const level: ProblemLevelCode =
    report.problemLevel ?? (report.hasProblem ? 'note' : 'none');
  return {
    picks,
    qty,
    checks,
    level,
    text: (level === 'none' ? report.note : report.problemText) ?? '',
    crew: report.crewCount ?? null,
    noWork: Boolean(report.isNoWork),
    noWorkReason: report.noWorkReason ?? null,
  };
};
