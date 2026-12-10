import {
  deadlineImpact,
  type FazatPlan,
  type ImpactRow,
} from '@/features/terreni/shared/terreni-fazat';
import { shortDay } from './text';

/** The phases that move if `code` ends on `newEnd` (as the API counts). */
export const impactOf = (
  plan: FazatPlan,
  code: string,
  newEnd: string,
): ImpactRow[] =>
  deadlineImpact(
    plan.phases
      .filter((p) => p.status !== 'nuk_aplikohet')
      .map((p) => ({
        code: p.code,
        nr: p.nr,
        title: p.title,
        dependsOn: p.dependsOn.map((d) => d.code),
        planStart: p.planStart,
        planEnd: p.planEnd,
        done: p.phaseStatus === 'kryer',
        started: p.phaseStatus === 'ne_pune',
      })),
    code,
    newEnd,
  );

/** "8.4 Montimi i paneleve mbaron më 13 jan në vend të 8 jan." */
export const impactSentence = (rows: ImpactRow[], lastDay: string | null) => {
  if (rows.length === 0) {
    return 'Asnjë fazë tjetër nuk lëviz.';
  }
  const parts = rows.map(
    (r) =>
      `${r.nr} ${r.title} mbaron më ${shortDay(r.newEnd)} në vend të ${shortDay(r.planEnd)}`,
  );
  const end = rows
    .map((r) => r.newEnd ?? '')
    .sort()
    .reverse()[0];
  const tail =
    lastDay && end
      ? end > lastDay
        ? ` Dorëzimi shtyhet nga ${shortDay(lastDay)} në ${shortDay(end)}.`
        : ` Dorëzimi më ${shortDay(lastDay)} nuk preket.`
      : '';
  return `${parts.join('; ')}.${tail}`;
};

/** The plan's last day: the latest deadline of a live phase. */
export const planLastDay = (plan: FazatPlan) =>
  plan.phases
    .filter((p) => p.status !== 'nuk_aplikohet')
    .map((p) => p.planEnd ?? '')
    .sort()
    .reverse()[0] || null;
