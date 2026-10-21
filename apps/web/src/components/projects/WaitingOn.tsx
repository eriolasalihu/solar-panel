import {
  ActionIcon,
  Avatar,
  Box,
  Collapse,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck, IconChevronDown, IconMoodCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUpdateDependency } from '@/api/queries';
import { EmptyState, Panel } from '@/components/common';
import { TONE_CLASSES, type Tone } from '@/config';
import type { IWaitItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { pluralize } from '@/utils';

/** A group longer than this shows its first lines and a "+ n të tjera". */
const FOLD_AFTER = 2;

/** How long a wait has run: grey, amber from a week, red from two. */
const ageTone = (days: number): Tone =>
  days >= 14 ? 'danger' : days >= 7 ? 'warning' : 'neutral';

const ageLabel = (days: number) =>
  days === 0 ? 'sot' : pluralize(days, 'ditë', 'ditë');

const AgePill = ({ days }: { days: number }) => (
  <Box
    component='span'
    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ${TONE_CLASSES[ageTone(days)]}`}
  >
    {ageLabel(days)}
  </Box>
);

/** One thing we wait for: what, for which project, how long; ✓ closes a Pritje. */
const WaitRow = ({ wait }: { wait: IWaitItem }) => {
  const resolve = useUpdateDependency();
  return (
    <Box component='li' className='flex items-center gap-1'>
      <UnstyledButton
        component={Link}
        to={projectPath(wait.project.id)}
        className='flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <Box className='min-w-0 flex-1'>
          <Text className='truncate text-sm text-default'>{wait.what}</Text>
          <Text className='truncate text-xs text-secondary'>
            {wait.project.title}
          </Text>
        </Box>
        <AgePill days={wait.days} />
      </UnstyledButton>
      {wait.source === 'DEPENDENCY' && (
        <Tooltip label='U zgjidh' withArrow>
          <ActionIcon
            size={36}
            radius='xl'
            variant='subtle'
            className='shrink-0 text-secondary hover:text-success-fg'
            loading={resolve.isPending}
            onClick={() =>
              resolve.mutate({ id: wait.id, payload: { resolved: true } })
            }
            aria-label={`U zgjidh: ${wait.who} · ${wait.what}`}
          >
            <IconCheck size={18} aria-hidden />
          </ActionIcon>
        </Tooltip>
      )}
    </Box>
  );
};

type Group = { who: string; waits: IWaitItem[]; oldest: number };

/** Everyone we wait on, the longest wait first. */
const groupByWho = (waits: IWaitItem[]): Group[] => {
  const byWho = new Map<string, IWaitItem[]>();
  for (const wait of waits) {
    byWho.set(wait.who, [...(byWho.get(wait.who) ?? []), wait]);
  }
  return [...byWho.entries()]
    .map(([who, list]) => {
      const sorted = [...list].sort((a, b) => b.days - a.days);
      return { who, waits: sorted, oldest: sorted[0]?.days ?? 0 };
    })
    .sort((a, b) => b.oldest - a.oldest);
};

/** One party (KEDS, Vesa, Stoku…): who, how many, then their lines. */
const WaitGroup = ({ group }: { group: Group }) => {
  const [open, setOpen] = useState(false);
  const shown = group.waits.slice(0, FOLD_AFTER);
  const rest = group.waits.slice(FOLD_AFTER);

  return (
    <Box className='rounded-xl bg-surface-muted p-2'>
      <Box className='flex items-center gap-2.5 px-2 pb-1 pt-0.5'>
        <Avatar name={group.who} color='initials' radius='xl' size={28} />
        <Text className='min-w-0 flex-1 truncate text-sm font-semibold text-default'>
          {group.who}
        </Text>
        <Text className='shrink-0 text-xs text-secondary'>
          {pluralize(group.waits.length, 'gjë', 'gjëra')}
        </Text>
      </Box>
      <Box component='ul' className='flex flex-col rounded-lg bg-surface'>
        {shown.map((wait) => (
          <WaitRow key={wait.key} wait={wait} />
        ))}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box component='ul' className='flex flex-col rounded-lg bg-surface'>
              {rest.map((wait) => (
                <WaitRow key={wait.key} wait={wait} />
              ))}
            </Box>
          </Collapse>
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='mt-1 flex min-h-[36px] w-full items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={14}
              aria-hidden
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
            />
            {open ? 'Më pak' : `+ ${rest.length} të tjera`}
          </UnstyledButton>
        </>
      )}
    </Box>
  );
};

/**
 * "Në pritje": what we are waiting for from others, grouped by who (KEDS,
 * a client, Stoku…), the longest wait first. Each line says what and for
 * which project, with its age as a pill: grey, amber from a week, red
 * from two. Long groups (all of Stoku's requests) fold after two lines.
 */
const WaitingOn = ({ waits }: { waits: IWaitItem[] }) => {
  const groups = groupByWho(waits);
  return (
    <Panel
      title='Në pritje'
      description={
        waits.length > 0
          ? `${pluralize(waits.length, 'përgjigje', 'përgjigje')} nga ${pluralize(groups.length, 'palë', 'palë')}`
          : undefined
      }
      compact
    >
      {groups.length === 0 ? (
        <EmptyState icon={IconMoodCheck} compact>
          Askush nuk po pritet tani.
        </EmptyState>
      ) : (
        <Box className='flex flex-col gap-2'>
          {groups.map((group) => (
            <WaitGroup key={group.who} group={group} />
          ))}
        </Box>
      )}
    </Panel>
  );
};

export default WaitingOn;
