import {
  FIELD_PHASE_ORDER,
  FIELD_PHASE_SHORT,
  FIELD_TEXT,
  fieldPhaseNumber,
  fieldProgressText,
  STAGE_BY_KEY,
  type Tone,
} from '@/config';
import {
  UserKind,
  type FieldProjectSummary,
  type FieldReport,
} from '@/interfaces';
import { fieldAuthorText } from '@/utils';

/** Who sent a report: "Arben · Elektro Sh.p.k.", or "Raportoi Rroni". */
export const reportAuthor = (report: FieldReport) =>
  report.submittedBy.kind === UserKind.STAFF
    ? FIELD_TEXT.reportedByStaff(report.submittedBy.fullName)
    : fieldAuthorText(report);

export const reportHasProblem = (report: FieldReport) =>
  Boolean(report.problems) || report.problemPhotos.length > 0;

export const reportHasNeeds = (report: FieldReport) =>
  Boolean(report.needs) || report.needLines.length > 0;

/** One status word for the inbox's narrow list, the most urgent first. */
export const reportStatusWord = (
  report: FieldReport,
): { label: string; tone: Tone } => {
  if (reportHasProblem(report)) return { label: 'Problem', tone: 'danger' };
  if (reportHasNeeds(report)) return { label: 'Material', tone: 'info' };
  if (report.revision > 1) return { label: 'Rregulluar', tone: 'neutral' };
  return { label: 'Pret', tone: 'warning' };
};

/**
 * "Faza 3 nga 10 · Shtyllat · 310 / 576 shtylla", or all phases done; for
 * a project with no field plan yet, where it stands: "Pa plan · Oferta".
 */
export const fieldProjectPhaseLine = (p: FieldProjectSummary) => {
  if (p.hasPlan === false) {
    const stage = STAGE_BY_KEY[p.stage as keyof typeof STAGE_BY_KEY];
    return stage ? `Pa plan terreni · ${stage.label}` : 'Pa plan terreni';
  }
  if (!p.currentPhase) return `Të ${FIELD_PHASE_ORDER.length} fazat të kryera`;
  const current = p.phases.find((ph) => ph.phase === p.currentPhase);
  const progress =
    current && fieldProgressText(current.done, current.total, current.unit);
  return [
    `Faza ${fieldPhaseNumber(p.currentPhase)} nga ${FIELD_PHASE_ORDER.length}`,
    FIELD_PHASE_SHORT[p.currentPhase],
    progress,
  ]
    .filter(Boolean)
    .join(' · ');
};
