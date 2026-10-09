import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { IconTile } from '@/components/common';
import {
  ALERT_LEVEL_LOOKS,
  TONE_SURFACE_CLASSES,
  TONE_TEXT_CLASSES,
} from '@/config';
import type { IProjectAlert } from '@/interfaces';
import { projectPath } from '@/routes/paths';

type AlertListProps = {
  alerts: IProjectAlert[];
  /** Each sentence opens its project (off on the project's own page). */
  linked?: boolean;
  /**
   * Small tinted rows with a plain icon (the profile's side column, the
   * "Sot" tab); with `linked` the whole row is the link, with a chevron.
   */
  compact?: boolean;
};

/** Warning sentences, each with an icon and its color. */
const AlertList = ({
  alerts,
  linked = false,
  compact = false,
}: AlertListProps) => (
  <Box component='ul' className='flex flex-col gap-2'>
    {alerts.map((alert) => {
      const { tone, icon: AlertIcon } = ALERT_LEVEL_LOOKS[alert.level];
      if (compact) {
        const row = `flex items-start gap-2 rounded-lg px-3 py-2 ring-1 ${TONE_SURFACE_CLASSES[tone]}`;
        const body = (
          <>
            <AlertIcon
              size={16}
              aria-hidden
              className={`mt-0.5 shrink-0 ${TONE_TEXT_CLASSES[tone]}`}
            />
            <Text className='min-w-0 flex-1 text-[13px] leading-snug text-default'>
              {alert.text}
            </Text>
            {linked && (
              <IconChevronRight
                size={16}
                aria-hidden
                className='mt-0.5 shrink-0 text-tertiary'
              />
            )}
          </>
        );
        return (
          <Box
            component='li'
            key={alert.key}
            className={linked ? undefined : row}
          >
            {linked ? (
              // The whole tinted row is the link, so it is easy to hit.
              <UnstyledButton
                component={Link}
                to={projectPath(alert.projectId)}
                className={`${row} w-full transition-shadow hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}
              >
                {body}
              </UnstyledButton>
            ) : (
              body
            )}
          </Box>
        );
      }
      const icon = AlertIcon;
      const body = (
        <>
          <IconTile icon={icon} tone={tone} size='sm' round ringed />
          <Text className='min-w-0 flex-1 text-sm text-default'>
            {alert.text}
          </Text>
          {linked && (
            <IconChevronRight
              size={16}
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
              className='flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-surface/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            >
              {body}
            </UnstyledButton>
          ) : (
            <Box className='flex items-center gap-2.5 py-0.5'>{body}</Box>
          )}
        </Box>
      );
    })}
  </Box>
);

export default AlertList;
