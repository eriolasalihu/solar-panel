import { Avatar, Box, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import type { IWaitItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { pluralize } from '@/utils';

type WaitsListProps = {
  waits: IWaitItem[];
  /** Adds the project's name and opens it (off on its own page). */
  linked?: boolean;
};

/**
 * "Besi · Miratimi i 24 paneleve", "pritet prej 2 ditësh": a small avatar,
 * the sentence, the wait in muted text; linked rows end in a chevron.
 */
const WaitsList = ({ waits, linked = false }: WaitsListProps) => (
  <Box component='ul' className='-mx-2 flex flex-col divide-y divide-line'>
    {waits.map((wait) => {
      const since =
        wait.days === 0
          ? 'pritet që sot'
          : `pritet prej ${pluralize(wait.days, 'dite', 'ditësh')}`;
      const body = (
        <>
          <Avatar name={wait.who} color='initials' radius='xl' size={28} />
          <Box className='min-w-0 flex-1'>
            <Text className='text-sm text-default'>
              <strong>{wait.who}</strong> · {wait.what}
            </Text>
            <Text className='text-xs text-secondary'>
              {linked ? `${wait.project.title} · ${since}` : since}
            </Text>
          </Box>
        </>
      );
      return (
        <Box component='li' key={wait.key}>
          {linked ? (
            <UnstyledButton
              component={Link}
              to={projectPath(wait.project.id)}
              className='flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            >
              {body}
              <IconChevronRight
                size={16}
                aria-hidden
                className='shrink-0 text-tertiary'
              />
            </UnstyledButton>
          ) : (
            <Box className='flex items-center gap-2.5 px-2 py-1.5'>{body}</Box>
          )}
        </Box>
      );
    })}
  </Box>
);

export default WaitsList;
