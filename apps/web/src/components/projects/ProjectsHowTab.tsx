import { Box, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { NumberedSteps, Panel } from '@/components/common';
import {
  PROJECT_CREATE_STEPS,
  PROJECT_OFFLINE,
  PROJECT_RULES,
  PROJECT_STAGES,
  PROJECT_WHO_SEES,
} from '@/config';

/** "Si punon": the 9 stages, the rules, who sees what, how to start. */
const ProjectsHowTab = () => (
  <Box className='flex flex-col gap-6'>
    <Panel
      title='9 fazat e një projekti'
      description='Çdo projekt kalon nëpër këto faza, me radhë.'
    >
      <Box component='ol' className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
        {PROJECT_STAGES.map((stage) => (
          <Box
            component='li'
            key={stage.stage}
            className='flex items-start gap-3 rounded-xl bg-surface-muted p-4 ring-1 ring-line'
          >
            <span
              aria-hidden
              className='flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-on-primary'
            >
              {stage.number}
            </span>
            <Box className='min-w-0'>
              <Text className='text-lg font-bold text-default'>
                <span className='sr-only'>Faza {stage.number}: </span>
                {stage.label}
              </Text>
              <Text className='text-base text-secondary'>
                {stage.description}
              </Text>
            </Box>
          </Box>
        ))}
      </Box>
    </Panel>

    <Box className='grid gap-6 xl:grid-cols-2'>
      <Panel title='Rregullat'>
        <Box component='ul' className='flex flex-col gap-3'>
          {PROJECT_RULES.map((rule) => (
            <Box component='li' key={rule} className='flex items-start gap-3'>
              <IconCheck
                size={22}
                className='mt-0.5 shrink-0 text-success-fg'
                aria-hidden
              />
              <Text className='text-base text-default'>{rule}</Text>
            </Box>
          ))}
        </Box>
      </Panel>
      <Panel title='Si krijohet një projekt i ri'>
        <NumberedSteps steps={PROJECT_CREATE_STEPS} />
      </Panel>
      <Panel title='Kush çka sheh'>
        <Text className='text-lg text-default'>{PROJECT_WHO_SEES}</Text>
      </Panel>
      <Panel title='Kur nuk ka internet'>
        <Text className='text-lg text-default'>{PROJECT_OFFLINE}</Text>
      </Panel>
    </Box>
  </Box>
);

export default ProjectsHowTab;
