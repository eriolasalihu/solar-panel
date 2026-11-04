import { Badge, Box, Text } from '@mantine/core';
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
 * "Si punon": the 5 stages ("5 fazat e projektit"), each with its numbered
 * steps and who does them, the key stages marked; then the rules, how to
 * start, who sees what and working offline, two compact Panels a row on
 * wide screens.
 */
const ProjectsHowTab = () => (
  <Box className='flex flex-col gap-4'>
    <Panel
      title={`${PROJECT_STAGES.length} fazat e projektit`}
      description='Çdo projekt kalon nëpër këto faza, me radhë. Çdo fazë ka hapat e saj; projekti kalon më tej kur të gjithë janë shënuar.'
      compact
    >
      <Box component='ol' className='grid gap-3 sm:grid-cols-2 xl:grid-cols-5'>
        {PROJECT_STAGES.map((stage) => (
          <Box
            component='li'
            key={stage.stage}
            className={`flex flex-col gap-2 rounded-xl p-3 ring-1 ${
              stage.isKey
                ? 'bg-surface ring-primary/40'
                : 'bg-surface-muted ring-line'
            }`}
          >
            <Box className='flex items-start justify-between gap-2'>
              <span
                aria-hidden
                className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary'
              >
                {stage.number}
              </span>
              {stage.isKey && (
                <Badge size='sm' variant='light' color='warning'>
                  Fazë kyçe
                </Badge>
              )}
            </Box>
            <Box>
              <Text className='text-sm font-semibold text-default'>
                <span className='sr-only'>Faza {stage.number}: </span>
                {stage.label}
              </Text>
              <Text className='text-xs text-secondary'>
                {stage.description}
              </Text>
            </Box>
            <Box component='ol' className='flex flex-col gap-1.5'>
              {stage.steps.map((step) => (
                <Box
                  component='li'
                  key={step.code}
                  className='rounded-lg bg-surface-muted px-2.5 py-2 ring-1 ring-line/60'
                >
                  <Text className='text-xs font-semibold text-default'>
                    <span className='mr-1 tabular-nums'>{step.code}</span>
                    {step.label}
                  </Text>
                  <Text className='text-xs text-secondary'>
                    {step.description}
                  </Text>
                  {step.owner && (
                    <Text className='text-xs font-medium text-primary-fg'>
                      {step.owner}
                    </Text>
                  )}
                </Box>
              ))}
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
