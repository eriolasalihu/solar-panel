import { Box, Text } from '@mantine/core';
import { PROJECT_STAGES, STAGE_BY_KEY } from '@/config';
import type { ProjectStage } from '@/interfaces';
import { stageSentence, stageShort } from '@/utils';

const segmentClass = (number: number, current: number) =>
  number < current
    ? 'bg-success-solid'
    : number === current
      ? 'bg-accent'
      : 'bg-line';

/** Nine small bars (done green, current yellow) and "7/9 · Instalimi". */
const StageProgress = ({ project }: { project: { stage: ProjectStage } }) => {
  const current = STAGE_BY_KEY[project.stage].number;
  return (
    <Box className='min-w-0'>
      <Box
        role='img'
        aria-label={stageSentence(project)}
        className='flex gap-1'
      >
        {PROJECT_STAGES.map((s) => (
          <span
            key={s.stage}
            className={`h-1.5 flex-1 rounded-full ${segmentClass(s.number, current)}`}
          />
        ))}
      </Box>
      <Text aria-hidden className='mt-1.5 text-caption text-secondary'>
        {stageShort(project)}
      </Text>
    </Box>
  );
};

export default StageProgress;
