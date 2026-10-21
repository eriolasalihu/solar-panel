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

/**
 * "Si punon": the 9 stages as small numbered tiles, then the rules, how to
 * start, who sees what and working offline, two compact Panels a row on
 * wide screens.
 */
const ProjectsHowTab = () => (
  <Box className='flex flex-col gap-4'>
    <Panel
      title='9 fazat e një projekti'
      description='Çdo projekt kalon nëpër këto faza, me radhë.'
      compact
    >
      <Box component='ol' className='grid gap-2 sm:grid-cols-2 xl:grid-cols-3'>
        {PROJECT_STAGES.map((stage) => (
          <Box
            component='li'
            key={stage.stage}
            className='flex items-start gap-3 rounded-xl bg-surface-muted p-3 ring-1 ring-line'
          >
            <span
              aria-hidden
              className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary'
            >
              {stage.number}
            </span>
            <Box className='min-w-0'>
              <Text className='text-sm font-semibold text-default'>
                <span className='sr-only'>Faza {stage.number}: </span>
                {stage.label}
              </Text>
              <Text className='text-xs text-secondary'>
                {stage.description}
              </Text>
            </Box>
          </Box>
        ))}
      </Box>
    </Panel>

    <Box className='grid items-start gap-4 xl:grid-cols-2'>
      <Panel title='Rregullat' compact>
        <Box component='ul' className='flex flex-col gap-2'>
          {PROJECT_RULES.map((rule) => (
            <Box component='li' key={rule} className='flex items-start gap-2'>
              <IconCheck
                size={16}
                className='mt-0.5 shrink-0 text-success-fg'
                aria-hidden
              />
              <Text className='text-sm text-default'>{rule}</Text>
            </Box>
          ))}
        </Box>
      </Panel>
      <Panel title='Si krijohet një projekt i ri' compact>
        <NumberedSteps steps={PROJECT_CREATE_STEPS} compact />
      </Panel>
      <Panel title='Kush çka sheh' compact>
        <Text className='text-sm text-default'>{PROJECT_WHO_SEES}</Text>
      </Panel>
      <Panel title='Kur nuk ka internet' compact>
        <Text className='text-sm text-default'>{PROJECT_OFFLINE}</Text>
      </Panel>
    </Box>
  </Box>
);

export default ProjectsHowTab;
