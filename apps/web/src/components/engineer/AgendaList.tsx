import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { format } from 'date-fns';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, EmptyState, TagPill } from '@/components/common';
import { cx } from '@/components/common/cx';
import { ENGINEER_TEXT } from '@/config';
import {
  AgendaKind,
  type IAgendaItem,
  type IEngineerProject,
} from '@/interfaces';
import { engineerCalcPath, engineerProjectPath } from '@/routes/paths';
import AgendaActions from './AgendaActions';
import { useAgendaDone } from './AgendaDone';
import { agendaLook } from './AgendaLook';

type AgendaListProps = {
  items: IAgendaItem[];
  /** The engineer's projects: where "Thirr" and "Harta" get the phone and city. */
  projects: IEngineerProject[];
};

/** An offer opens the calculator for its client; the rest open the project. */
const linkOf = (item: IAgendaItem) => {
  if (item.projectId === null) return null;
  return item.kind === AgendaKind.OFFER
    ? engineerCalcPath(item.projectId)
    : engineerProjectPath(item.projectId);
};

/** 'HH:mm' now, ticking each minute, so the "tani" line moves on its own. */
const useClock = () => {
  const read = () => format(new Date(), 'HH:mm');
  const [now, setNow] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

/** The sun-yellow line between what has started and what is still ahead. */
const NowMarker = ({ now }: { now: string }) => (
  <li
    role='separator'
    aria-label={`Tani, ora ${now}`}
    className='flex items-center gap-2 py-1'
  >
    <span aria-hidden className='h-0.5 w-3 shrink-0 rounded-full bg-accent' />
    <span
      aria-hidden
      className='rounded-full bg-accent px-2.5 py-0.5 text-sm font-bold tabular-nums text-on-accent'
    >
      Tani · {now}
    </span>
    <span aria-hidden className='h-0.5 flex-1 rounded-full bg-accent' />
  </li>
);

type RowProps = {
  item: IAgendaItem;
  past: boolean;
  done: boolean;
  actions: ReactNode;
};

const AgendaRow = ({ item, past, done, actions }: RowProps) => {
  const look = agendaLook(item);
  const to = linkOf(item);
  const body = (
    <>
      <Text
        component='div'
        className={cx(
          'w-12 shrink-0 text-sm font-bold tabular-nums',
          done || past ? 'text-secondary' : 'text-default',
        )}
      >
        {item.time ?? (
          <>
            <span aria-hidden>—</span>
            <span className='sr-only'>Pa orë</span>
          </>
        )}
      </Text>
      <Box className='min-w-0 flex-1'>
        <Box className='flex min-w-0 items-center gap-2'>
          <TagPill label={look.label} tone={look.tone} icon={look.icon} />
          <Text
            component='span'
            className={cx(
              'min-w-0 truncate text-base font-semibold',
              done
                ? 'text-secondary line-through decoration-1'
                : 'text-default',
            )}
          >
            {look.title}
          </Text>
        </Box>
        {item.detail && (
          <Text className='mt-0.5 truncate text-sm text-secondary'>
            {item.detail}
          </Text>
        )}
        {/* Said once, after the title, so a reader hears what it is first. */}
        {(done || past) && (
          <span className='sr-only'>{done ? 'E kryer.' : 'Ka filluar.'}</span>
        )}
      </Box>
    </>
  );
  // One row: the words open the item; the ✓ and ⋯ sit beside them (a
  // button can't live inside a link). Only the words fade once started.
  const bodyClass = cx(
    'flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 pr-1',
    (done || past) && 'opacity-60',
  );
  return (
    <Card
      padding='none'
      tone={look.tone}
      className='flex items-center overflow-hidden'
    >
      {to ? (
        <Box
          component={Link}
          to={to}
          className={cx(
            bodyClass,
            'transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-surface-hover',
          )}
        >
          {body}
        </Box>
      ) : (
        <Box className={bodyClass}>{body}</Box>
      )}
      {actions}
    </Card>
  );
};

/**
 * "Agjenda e ditës" by hour, one compact row each so a busy day stays
 * short: time, a chip in the company calendar's colours, the project and
 * one detail line, then ✓ and ⋯ at the end. What has already started is
 * folded into "Më herët sot (N)" above the "tani" line; done events are
 * ticked and struck through.
 */
const AgendaList = ({ items, projects }: AgendaListProps) => {
  const now = useClock();
  const [showEarlier, setShowEarlier] = useState(false);
  const { doneIds, markDone, pendingId } = useAgendaDone();
  const byProject = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  if (items.length === 0) {
    return <EmptyState>{ENGINEER_TEXT.agendaEmpty}</EmptyState>;
  }

  // Times come sorted with the untimed (deadlines) last, so the started
  // ones are a prefix; without any hour, there is no "now" to show.
  const isPast = (item: IAgendaItem) => item.time !== null && item.time < now;
  const timed = items.some((item) => item.time !== null);
  const firstAhead = items.findIndex((item) => !isPast(item));
  const markerAt = firstAhead === -1 ? items.length : firstAhead;

  // Started rows (before the marker) stay folded unless asked for.
  const earlier = timed ? markerAt : 0;

  return (
    <Box component='ol' className='flex flex-col gap-2'>
      {earlier > 0 && (
        <li>
          <UnstyledButton
            onClick={() => setShowEarlier((v) => !v)}
            aria-expanded={showEarlier}
            className='flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-secondary hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={18}
              aria-hidden
              className={cx(
                'transition-transform',
                !showEarlier && '-rotate-90',
              )}
            />
            Më herët sot ({earlier})
          </UnstyledButton>
        </li>
      )}
      {items.map((item, index) => {
        if (index < earlier && !showEarlier) return null;
        const project =
          item.projectId === null ? undefined : byProject.get(item.projectId);
        const done = doneIds.has(item.id);
        return (
          <Fragment key={item.id}>
            {timed && index === markerAt && <NowMarker now={now} />}
            <li>
              <AgendaRow
                item={item}
                past={isPast(item)}
                done={done}
                actions={
                  <AgendaActions
                    item={item}
                    title={agendaLook(item).title}
                    done={done}
                    phone={project?.phone ?? null}
                    city={project?.city || null}
                    saving={pendingId === item.id}
                    onDone={markDone}
                  />
                }
              />
            </li>
          </Fragment>
        );
      })}
      {timed && markerAt === items.length && <NowMarker now={now} />}
    </Box>
  );
};

export default AgendaList;
