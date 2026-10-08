import { Button } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { ENGINEER_BUTTON } from '@/config';
import { usePhaseAdvance } from '@/hooks';
import type { IEngineerProject } from '@/interfaces';
import NextPhaseModal from './NextPhaseModal';

/**
 * "Kalo në fazën tjetër": shown only once the phase's list is closed,
 * as the screen's main (yellow) button. Until then the "Çka mbetet" card
 * says where ticking leads.
 */
const NextPhaseSection = ({ project }: { project: IEngineerProject }) => {
  const move = usePhaseAdvance(project);
  if (!move.canAdvance) return null;

  return (
    <>
      <Button
        size='xl'
        fullWidth
        rightSection={<IconArrowRight size={24} aria-hidden />}
        onClick={move.ask}
        {...ENGINEER_BUTTON.accent}
      >
        {move.next ? `Kalo te «${move.next.label}»` : 'Mbyll dorëzimin'}
      </Button>
      <NextPhaseModal
        opened={move.confirming}
        onClose={move.cancel}
        onConfirm={move.confirm}
        loading={move.loading}
        project={project}
        nextLabel={move.next?.label ?? null}
      />
    </>
  );
};

export default NextPhaseSection;
