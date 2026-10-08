import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { IconTile } from '@/components/common';
import { ALERT_LEVEL_LOOKS } from '@/config';
import type { IProjectAlert } from '@/interfaces';
import { projectPath } from '@/routes/paths';

type AlertListProps = {
  alerts: IProjectAlert[];
  /** Each sentence opens its project (off on the project's own page). */
  linked?: boolean;
};

/** Warning sentences, each with an icon and its color. */
const AlertList = ({ alerts, linked = false }: AlertListProps) => (
  <Box component='ul' className='flex flex-col gap-2'>
    {alerts.map((alert) => {
      const { tone, icon } = ALERT_LEVEL_LOOKS[alert.level];
      const body = (
        <>
          <IconTile icon={icon} tone={tone} round ringed />
          <Text className='min-w-0 flex-1 text-base text-default'>
            {alert.text}
          </Text>
          {linked && (
            <IconChevronRight
              size={20}
              className='shrink-0 text-tertiary'
              aria-hidden
            />
          )}
        </>
      );
      return (
        <Box component='li' key={alert.key}>
          {linked ? (
            <UnstyledButton
              component={Link}
              to={projectPath(alert.projectId)}
              className='flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            >
              {body}
            </UnstyledButton>
          ) : (
            <Box className='flex items-center gap-3 py-1'>{body}</Box>
          )}
        </Box>
      );
    })}
  </Box>
);

export default AlertList;
