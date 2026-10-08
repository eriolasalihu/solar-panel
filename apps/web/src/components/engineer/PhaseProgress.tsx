import { Box, Text } from '@mantine/core';
import type { IEngineerProject } from '@/interfaces';
import { phaseStepLine } from '@/utils';
import PhaseBar from './PhaseBar';

type PhaseProgressProps = {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
  late?: boolean;
};

/** The 7 segments with "Faza 5 nga 7: Instalimi" under them. */
const PhaseProgress = ({ project, late }: PhaseProgressProps) => (
  <Box className='flex flex-col gap-2'>
    <PhaseBar project={project} late={late} />
    <Text className='text-base font-semibold text-default'>
      {phaseStepLine(project)}
    </Text>
  </Box>
);

export default PhaseProgress;
