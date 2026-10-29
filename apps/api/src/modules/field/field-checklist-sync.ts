import {
  ChecklistState,
  FieldPhaseStatus,
  Prisma,
  ProjectStage,
} from '@prisma/client';
import { CHECKLIST_FIELD_LINKS } from '../../common/field-links';
import { SUBPHASE_BY_CODE } from './field-process';

type Tx = Prisma.TransactionClient;

/**
 * Ticks the project's stage checklists from its field work
 * (CHECKLIST_FIELD_LINKS): "Panelet e montuara" once phase 6 is done,
 * "Tokëzimi…" once sub-phase 4.5 is, and so on, on every stage's list.
 * Only ticks, like the stock's sync: a line ticked by hand stays, and
 * reopening field work doesn't untick (the history keeps both). Each
 * tick is a history line. Call after any field phase or sub-phase change.
 */
export async function syncChecklistFromField(
  tx: Tx,
  projectId: number,
  userId: number | null,
) {
  const [phases, subphases] = await Promise.all([
    tx.fieldPhase.findMany({
      where: { projectId, status: FieldPhaseStatus.DONE },
      select: { phase: true },
    }),
    tx.fieldSubphase.findMany({
      where: { projectId, done: true },
      select: { code: true },
    }),
  ]);
  if (phases.length === 0 && subphases.length === 0) return;
  const donePhases = new Set<string>(phases.map((p) => p.phase));
  const doneSubs = new Set(subphases.map((s) => s.code));
  const isDone = (source: { phase: string } | { subphase: string }) =>
    'phase' in source
      ? donePhases.has(source.phase)
      : doneSubs.has(source.subphase) ||
        donePhases.has(SUBPHASE_BY_CODE.get(source.subphase)?.phase ?? '');

  const due: { stage: ProjectStage; label: string }[] = [];
  for (const [stage, links] of Object.entries(CHECKLIST_FIELD_LINKS)) {
    for (const [label, source] of Object.entries(links ?? {})) {
      if (isDone(source)) due.push({ stage: stage as ProjectStage, label });
    }
  }
  if (due.length === 0) return;

  const items = await tx.projectChecklistItem.findMany({
    where: {
      projectId,
      state: { not: ChecklistState.DONE },
      OR: due.map((d) => ({ stage: d.stage, label: d.label })),
    },
    select: { id: true, label: true },
  });
  if (items.length === 0) return;
  const now = new Date();
  await tx.projectChecklistItem.updateMany({
    where: { id: { in: items.map((i) => i.id) } },
    data: { state: ChecklistState.DONE, doneAt: now, doneById: userId },
  });
  await tx.projectActivity.createMany({
    data: items.map((i) => ({
      projectId,
      userId,
      text: `U shënua nga terreni: ${i.label}`,
    })),
  });
}
