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
import { EmptyState, Panel, SectionLabel } from '@/components/common';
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
export const WaitRow = ({ wait }: { wait: IWaitItem }) => {
  const resolve = useUpdateDependency();
  return (
    <Box
      component='li'
      className='flex items-center gap-1 rounded-[14px] bg-surface-muted'
    >
      <UnstyledButton
        component={Link}
        to={projectPath(wait.project.id)}
        className='flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-[14px] px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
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

/** The stock rule, as the three short steps under the stock's waits. */
const STOCK_RULE = ['Raporto marrjen', 'Stoku miraton', 'Konfirmo shkarkimin'];

export const StockRule = () => (
  <Box className='mt-3.5 border-t border-line pt-3.5'>
    <SectionLabel>Rregulli i stokut</SectionLabel>
    <Box
      component='ol'
      className='mt-1 flex flex-wrap gap-x-4 gap-y-2 text-sub font-medium text-default'
    >
      {STOCK_RULE.map((step, i) => (
        <Box component='li' key={step} className='flex items-center gap-2'>
          <span
            aria-hidden
            className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-fg'
          >
            {i + 1}
          </span>
          {step}
        </Box>
      ))}
    </Box>
  </Box>
);

/** "+ 1 tjetër" / "+ 3 të tjera" under a folded list, "Më pak" when open. */
export const FoldButton = ({
  open,
  rest,
  onToggle,
}: {
  open: boolean;
  rest: number;
  onToggle: () => void;
}) => (
  <UnstyledButton
    onClick={onToggle}
    aria-expanded={open}
    className='mt-2 flex min-h-[40px] w-full items-center gap-1.5 rounded-xl px-2 text-sub font-semibold text-primary-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
  >
    <IconChevronDown
      size={16}
      aria-hidden
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
    />
    {open ? 'Më pak' : rest === 1 ? '+ 1 tjetër' : `+ ${rest} të tjera`}
  </UnstyledButton>
);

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
    <Box component='section' aria-label={group.who}>
      <Box className='flex items-center gap-3 pb-3'>
        <Avatar
          name={group.who}
          color='initials'
          variant='light'
          radius={11}
          size={36}
          classNames={{ placeholder: 'text-xs font-bold' }}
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
          <FoldButton
            open={open}
            rest={rest.length}
            onToggle={() => setOpen((o) => !o)}
          />
        </>
      )}
      {group.waits.some((w) => w.source === 'STOCK_REQUEST') && <StockRule />}
    </Box>
  );
};

/**
 * "Në pritje": what we are waiting for from others, grouped by who (KEDS,
 * a client, Stoku…), the longest wait first. Each line says what and for
 * which project, with its age as a pill: grey, amber from a week, red
 * from two. Long groups (all of Stoku's requests) fold after two lines;
 * under the stock's waits, the stock rule in three steps.
 */
const WaitingOn = ({
  waits,
  className,
}: {
  waits: IWaitItem[];
  className?: string;
}) => {
  const groups = groupByWho(waits);
  return (
    <Panel
      title='Në pritje'
      className={className}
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
        <Box className='flex flex-col gap-5 divide-y divide-line [&>*+*]:pt-5'>
          {groups.map((group) => (
            <WaitGroup key={group.who} group={group} />
          ))}
        </Box>
      )}
    </Panel>
  );
};

export default WaitingOn;
