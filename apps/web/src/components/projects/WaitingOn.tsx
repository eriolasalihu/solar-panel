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
    className={`shrink-0 rounded-full px-[9px] py-1 text-xs font-bold leading-tight tabular-nums ring-1 ${TONE_CLASSES[ageTone(days)]}`}
  >
    {ageLabel(days)}
  </Box>
);

/** One thing we wait for: what, for which project, how long; ✓ closes a Pritje. */
const WaitRow = ({ wait }: { wait: IWaitItem }) => {
  const resolve = useUpdateDependency();
  return (
    <Box
      component='li'
      className='flex items-center gap-1 rounded-xl bg-surface'
    >
      <UnstyledButton
        component={Link}
        to={projectPath(wait.project.id)}
        className='flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-xl px-3.5 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <Box className='min-w-0 flex-1'>
          <Text className='break-words text-sm font-bold text-default'>
            {wait.what}
          </Text>
          <Text className='truncate text-caption text-secondary'>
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
            className='mr-1.5 shrink-0 text-secondary hover:text-success-fg'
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
    <Box className='rounded-tile bg-surface-muted p-3 sm:p-4'>
      <Box className='flex items-center gap-3 px-1 pb-3'>
        <Avatar
          name={group.who}
          color='initials'
          radius={10}
          size={32}
          classNames={{ placeholder: 'font-bold' }}
        />
        <Text className='min-w-0 flex-1 truncate text-lead font-bold text-default'>
          {group.who}
        </Text>
        <Text className='shrink-0 text-sub text-secondary'>
          {pluralize(group.waits.length, 'gjë', 'gjëra')}
        </Text>
      </Box>
      <Box component='ul' className='flex flex-col gap-2'>
        {shown.map((wait) => (
          <WaitRow key={wait.key} wait={wait} />
        ))}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box component='ul' className='mt-2 flex flex-col gap-2'>
              {rest.map((wait) => (
                <WaitRow key={wait.key} wait={wait} />
              ))}
            </Box>
          </Collapse>
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='mt-2 flex min-h-[40px] w-full items-center gap-1.5 rounded-xl px-2 text-sub font-semibold text-primary-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={16}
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
    >
      {groups.length === 0 ? (
        <EmptyState icon={IconMoodCheck} compact>
          Askush nuk po pritet tani.
        </EmptyState>
      ) : (
        <Box className='flex flex-col gap-3'>
          {groups.map((group) => (
            <WaitGroup key={group.who} group={group} />
          ))}
        </Box>
      )}
    </Panel>
  );
};

export default WaitingOn;
