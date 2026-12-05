import { Box, Drawer, Text, UnstyledButton } from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconFlag,
} from '@tabler/icons-react';
import { useMemo } from 'react';
import { IconTile, Panel } from '@/components/common';
import { ProjectActionsContext, useProjectActions } from '@/hooks';
import type { ProjectDialog } from '@/interfaces';
import {
  AlertList,
  NextStepCard,
  ProjectDetailsSection,
} from '@/components/projects';

type ProjectSidePanelProps = {
  opened: boolean;
  onClose: () => void;
};

/**
 * What used to be the profile's right column, now on demand: the next
 * step, the warnings and the project's details in a drawer from the
 * right (full screen on a phone), so the tabs get the page's full width.
 * Picking an action in it closes the drawer first, so its dialog is
 * never behind it.
 */
export const ProjectSidePanel = ({
  opened,
  onClose,
}: ProjectSidePanelProps) => {
  const actions = useProjectActions();
  const { project } = actions;
  const inner = useMemo(
    () => ({
      project: actions.project,
      open: (dialog: ProjectDialog) => {
        onClose();
        actions.open(dialog);
      },
    }),
    [actions, onClose],
  );

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position='right'
      size={420}
      classNames={{
        content: 'max-sm:!w-full max-sm:!max-w-full bg-canvas',
        header: 'sticky top-0 z-10 border-b border-line bg-canvas px-5 py-4',
        body: 'px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4',
      }}
      closeButtonProps={{ 'aria-label': 'Mbyll' }}
      title={
        <Box className='flex items-center gap-3'>
          <IconTile icon={IconFlag} tone='primary' size='md' />
          <Box className='min-w-0'>
            <Text className='text-lg font-semibold leading-tight text-default'>
              Hapi i radhës
            </Text>
            <Text className='truncate text-sm text-secondary'>
              {project.title}
            </Text>
          </Box>
        </Box>
      }
    >
      <ProjectActionsContext.Provider value={inner}>
        <Box className='flex flex-col gap-4'>
          <NextStepCard />
          {project.alerts.length > 0 && (
            <Panel title={`Kujdes (${project.alerts.length})`} compact>
              <AlertList alerts={project.alerts} compact />
            </Panel>
          )}
          <ProjectDetailsSection />
        </Box>
      </ProjectActionsContext.Provider>
    </Drawer>
  );
};

/**
 * One thin line under the header when the stage is late or a warning is
 * serious, so it is not missed now that the side column is closed.
 * A click opens the side panel. Nothing when all is well.
 */
export const ProjectAttention = ({ onOpen }: { onOpen: () => void }) => {
  const { project } = useProjectActions();
  const late = project.daysLate > 0;
  const danger = project.alerts.filter((a) => a.level === 'DANGER');
  // Lighter warnings live on the tabs' badges and in the side panel.
  if (!late && danger.length === 0) return null;

  const text = late
    ? `${project.daysLate} ditë vonesë në këtë fazë${project.nextStep ? ` · Hapi i radhës: ${project.nextStep}` : ''}`
    : (danger[0]?.text ?? '');
  const more = danger.length - (late ? 0 : 1);

  return (
    <UnstyledButton
      onClick={onOpen}
      className='flex w-full items-center gap-2 rounded-xl bg-danger-soft px-3 py-2 text-left text-[13px] text-danger-fg ring-1 ring-danger-line transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
    >
      <IconAlertTriangle size={16} aria-hidden className='shrink-0' />
      <span className='min-w-0 flex-1 truncate font-medium'>{text}</span>
      {more > 0 && (
        <span className='shrink-0 font-semibold'>
          +{more} {more === 1 ? 'tjetër' : 'të tjera'}
        </span>
      )}
      <IconChevronRight size={16} aria-hidden className='shrink-0' />
    </UnstyledButton>
  );
};

export default ProjectSidePanel;
