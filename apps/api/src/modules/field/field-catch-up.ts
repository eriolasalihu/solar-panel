import { FieldPhaseStatus, Prisma, ProjectStage } from '@prisma/client';
import { STAGE_BY_KEY } from '../../common/phases';
import { syncChecklistFromField } from './field-checklist-sync';
import { FIELD_PROCESS } from './field-process';
import { fieldDoneThroughFor } from './field-progress';

/**
 * Marks the field phases done that the project's stage says are behind it
 * (fieldDoneThroughFor): a plan made for a project already at «Kyçja &
 * dorëzimi», or one moved there by hand, doesn't show installation work
 * still to do. Only touches a project that has field rows; never reopens a phase.
 * Plain function (no service) so ProjectsService can call it too.
 * Returns how many phases it closed.
 */
export async function catchUpFieldPhases(
  db: Prisma.TransactionClient,
  projectId: number,
  stage: ProjectStage,
  userId: number | null,
) {
  const through = fieldDoneThroughFor(stage);
  if (through === null) return 0;
  const keys = FIELD_PROCESS.filter((p) => p.number <= through).map(
    (p) => p.key,
  );
  const label = STAGE_BY_KEY[stage].label;
  const now = new Date();
  await db.fieldPhase.updateMany({
    where: {
      projectId,
      phase: { in: keys },
      status: { not: FieldPhaseStatus.DONE },
      startedAt: null,
    },
    data: { startedAt: now },
  });
  const { count } = await db.fieldPhase.updateMany({
    where: {
      projectId,
      phase: { in: keys },
      status: { not: FieldPhaseStatus.DONE },
    },
    data: {
      status: FieldPhaseStatus.DONE,
      doneAt: now,
      doneById: userId,
      doneReason: `Sipas fazës së projektit «${label}»`,
    },
  });
  if (count > 0) {
    // The stage lists' lines for that work tick too.
    await syncChecklistFromField(db, projectId, userId);
    await db.projectActivity.create({
      data: {
        projectId,
        userId,
        text: `Fazat e terrenit 1–${through} u shënuan të kryera sipas fazës së projektit «${label}»`,
      },
    });
  }
  return count;
}
