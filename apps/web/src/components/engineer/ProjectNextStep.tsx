import { Text } from '@mantine/core';
import { PROJECT_CARD_TEXT } from '@/config';
import { EngineerPhase, type IEngineerProject } from '@/interfaces';
import { nextPhaseOf, taskProgress } from '@/utils';

type ProjectNextStepProps = {
  project: Pick<IEngineerProject, 'phase' | 'finished' | 'tasks'>;
  /** A table cell: the step alone in one truncated small line. */
  compact?: boolean;
};

/**
 * What to do now: the first open item of the current phase's list ("Kanali ·
 * 40 m nga 60 m"); with the list closed, the move to the next phase. Null
 * once the project is finished.
 */
const nextStepOf = (p: ProjectNextStepProps['project']) => {
  if (p.finished) return null;
  const open = p.tasks.find((t) => !t.done);
  if (open) {
    const progress = taskProgress(open);
    return progress ? `${open.label} · ${progress}` : open.label;
  }
  if (p.phase === EngineerPhase.DESIGN) return PROJECT_CARD_TEXT.designNext;
  const next = nextPhaseOf(p);
  return next ? `Kalo te «${next.label}»` : PROJECT_CARD_TEXT.closeHandover;
};

/** "Hapi i radhës: …" on a project card, so it answers "what now?". */
const ProjectNextStep = ({
  project,
  compact = false,
}: ProjectNextStepProps) => {
  const step = nextStepOf(project);
  if (!step) return null;
  if (compact) {
    return (
      <Text className='truncate text-sm text-default' title={step}>
        {step}
      </Text>
    );
  }
  return (
    <Text className='text-base leading-snug text-default'>
      <span className='font-semibold'>{PROJECT_CARD_TEXT.nextStep}:</span>{' '}
      {step}
    </Text>
  );
};

export default ProjectNextStep;
