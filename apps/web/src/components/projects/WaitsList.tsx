import {
  ActionIcon,
  Avatar,
  Box,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck, IconChevronRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useUpdateDependency } from '@/api/queries';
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
 * the sentence, the wait in muted text; linked rows end in a chevron. A
 * Pritje has a ✓ "U zgjidh" that closes it (a stock request closes itself
 * when Besi decides).
 */
const WaitsList = ({ waits, linked = false }: WaitsListProps) => {
  const resolve = useUpdateDependency();
  return (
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
        const done = wait.source === 'DEPENDENCY' && (
          <Tooltip label='U zgjidh' withArrow>
            <ActionIcon
              size={36}
              radius='xl'
              variant='subtle'
              className='shrink-0 text-secondary hover:text-success-fg'
              loading={resolve.isPending && resolve.variables?.id === wait.id}
              onClick={() =>
                resolve.mutate({ id: wait.id, payload: { resolved: true } })
              }
              aria-label={`U zgjidh: ${wait.who} · ${wait.what}`}
            >
              <IconCheck size={18} aria-hidden />
            </ActionIcon>
          </Tooltip>
        );
        return (
          <Box
            component='li'
            key={wait.key}
            className='flex items-center gap-1'
          >
            {linked ? (
              <UnstyledButton
                component={Link}
                to={projectPath(wait.project.id)}
                className='flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                {body}
                <IconChevronRight
                  size={16}
                  aria-hidden
                  className='shrink-0 text-tertiary'
                />
              </UnstyledButton>
            ) : (
              <Box className='flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5'>
                {body}
              </Box>
            )}
            {done}
          </Box>
        );
      })}
    </Box>
  );
};

export default WaitsList;
