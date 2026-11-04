import { ChecklistState, FieldPhaseStatus, Prisma } from '@prisma/client';
import { STEP_FIELD_LINKS } from '../../common/field-links';
import { HANDOVER_STEP } from '../../common/phases';
import { syncOutcomeFromHandover } from '../projects/project-outcome';
import { SUBPHASE_BY_CODE } from './field-process';

type Tx = Prisma.TransactionClient;

/**
 * Ticks the project's steps from its field work (STEP_FIELD_LINKS):
 * 4.3 Panelet once field phase 6 is done, 5.1 Kyçja me KEDS once
 * sub-phase 8.4 is, and so on.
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

  const due = Object.entries(STEP_FIELD_LINKS)
    .filter(([, source]) => isDone(source))
    .map(([code]) => code);
  if (due.length === 0) return;

  const items = await tx.projectChecklistItem.findMany({
    where: {
      projectId,
      state: { not: ChecklistState.DONE },
      code: { in: due },
    },
    select: { id: true, code: true, label: true },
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
      text: `U shënua nga terreni: ${i.code} ${i.label}`,
    })),
  });
  // 5.3 Dorëzimi ticked by the field work: the deal is won.
  if (items.some((i) => i.code === HANDOVER_STEP)) {
    await syncOutcomeFromHandover(tx, projectId, userId);
  }
}
