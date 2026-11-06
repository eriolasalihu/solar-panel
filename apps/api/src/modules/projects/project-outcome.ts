import {
  ChecklistState,
  DealOutcome,
  Prisma,
  ProjectStage,
} from '@prisma/client';
import { HANDOVER_STEP } from '../../common/phases';

type Tx = Prisma.TransactionClient;

/**
 * Handing the job over (step 5.3 Dorëzimi) in "Kyçja & dorëzimi" wins the
 * deal (ticked earlier by mistake, it waits until the project gets there:
 * changeStage calls this again on the way in); unticking it reopens a deal
 * won that way. Called after any change to the project's
 * steps, by hand (ProjectWorkService) or from the field work. A deal lost,
 * or won by hand without 5.3, is left as it is. Returns the new outcome,
 * or null when nothing changed.
 */
export async function syncOutcomeFromHandover(
  tx: Tx,
  projectId: number,
  userId: number | null,
): Promise<DealOutcome | null> {
  const [project, step] = await Promise.all([
    tx.project.findUnique({
      where: { id: projectId },
      select: { outcome: true, stage: true },
    }),
    tx.projectChecklistItem.findFirst({
      where: { projectId, code: HANDOVER_STEP },
      select: { state: true },
    }),
  ]);
  if (!project || !step) return null;
  const handedOver = step.state === ChecklistState.DONE;

  let outcome: DealOutcome | null = null;
  if (
    handedOver &&
    project.outcome === DealOutcome.OPEN &&
    project.stage === ProjectStage.HANDOVER
  ) {
    outcome = DealOutcome.WON;
  } else if (!handedOver && project.outcome === DealOutcome.WON) {
    outcome = DealOutcome.OPEN;
  }
  if (!outcome) return null;

  await tx.project.update({
    where: { id: projectId },
    data: {
      outcome,
      closedAt: outcome === DealOutcome.WON ? new Date() : null,
    },
  });
  await tx.projectActivity.create({
    data: {
      projectId,
      userId,
      text:
        outcome === DealOutcome.WON
          ? 'Projekti u dorëzua (5.3) dhe u shënua si i fituar'
          : 'Dorëzimi (5.3) u hap përsëri: projekti u rihap',
    },
  });
  return outcome;
}
