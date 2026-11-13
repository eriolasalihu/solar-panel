import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight, IconFlag, IconMoodCheck } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Panel, SectionLabel } from '@/components/common';
import { ALERT_LEVEL_LOOKS, TONE_CLASSES, TONE_TEXT_CLASSES } from '@/config';
import type { AlertLevel, IProjectAlert, ITodayItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { pluralize } from '@/utils';

type Source = ITodayItem['source'] | 'ALERT';

/** A line of the card: a "Sot" item, or a warning shown as one. */
type Line = Omit<ITodayItem, 'source'> & {
  source: Source;
  level?: AlertLevel;
};

/** The four kinds of work, in the order they are shown. */
const GROUPS: { source: Source; label: string }[] = [
  { source: 'EVENT', label: 'Në plan sot' },
  { source: 'DEADLINE', label: 'Afati skadon sot' },
  { source: 'LATE', label: 'Me vonesë: ndiqni' },
  { source: 'ALERT', label: 'Kujdes' },
];

/**
 * The warnings this card doesn't already say: late projects are their
 * own group, long waits sit in "Në pritje", and a deadline that falls
 * today is already a line. What's left: missing stock, a deadline in a
 * day or two with the list unfinished, open issues, missing photos.
 */
const extraAlerts = (alerts: IProjectAlert[], items: ITodayItem[]): Line[] => {
  const dueToday = new Set(
    items.filter((i) => i.source === 'DEADLINE').map((i) => i.projectId),
  );
  return alerts
    .filter(
      (a) =>
        !a.key.startsWith('late-') &&
        !a.key.startsWith('wait-') &&
        !(a.key.startsWith('due-') && dueToday.has(a.projectId)),
    )
    .map((a) => ({
      key: a.key,
      time: null,
      title: a.projectTitle,
      detail: a.short,
      projectId: a.projectId,
      tone: 'red',
      source: 'ALERT',
      daysLate: null,
      level: a.level,
    }));
};

const ROW_CLASS =
  'flex min-h-[60px] w-full items-center gap-3.5 rounded-[14px] px-3.5 py-2 text-left';

/** The block left of a line: the hour, a flag, or the days late. */
const Lead = ({ item }: { item: Line }) => {
  if (item.source === 'ALERT' && item.level) {
    const { tone, icon: AlertIcon } = ALERT_LEVEL_LOOKS[item.level];
    return (
      <Box
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TONE_CLASSES[tone]}`}
      >
        <AlertIcon size={20} aria-hidden />
      </Box>
    );
  }
  if (item.source === 'LATE') {
    return (
      <Box className='flex h-[52px] w-16 shrink-0 flex-col items-center justify-center rounded-[14px] bg-danger-soft text-danger-fg'>
        <Text className='text-xl font-extrabold leading-none tabular-nums'>
          {item.daysLate ?? '–'}
        </Text>
        <Text className='mt-0.5 text-[11px] font-semibold leading-none'>
          ditë
        </Text>
      </Box>
    );
  }
  if (item.source === 'DEADLINE') {
    return (
      <Box className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning-fg'>
        <IconFlag size={20} aria-hidden />
      </Box>
    );
  }
  return (
    <Box className='flex h-[52px] w-16 shrink-0 items-center justify-center rounded-[14px] bg-info-soft text-info-fg'>
      <Text className='text-sm font-bold tabular-nums'>
        {item.time ?? 'Ditën'}
      </Text>
    </Box>
  );
};

/** A line opens its project when it has one. */
const Row = ({ item, children }: { item: Line; children: ReactNode }) =>
  item.projectId === null ? (
    <Box className={ROW_CLASS}>{children}</Box>
  ) : (
    <UnstyledButton
      component={Link}
      to={projectPath(item.projectId)}
      className={`${ROW_CLASS} transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}
    >
      {children}
      <IconChevronRight
        size={18}
        aria-hidden
        className='shrink-0 text-tertiary'
      />
    </UnstyledButton>
  );

/** "1 takim · 6 me vonesë": what today holds, in one line. */
const summary = (counts: Record<Source, number>) => {
  const parts = [
    counts.EVENT > 0 && pluralize(counts.EVENT, 'punë në plan', 'punë në plan'),
    counts.DEADLINE > 0 && pluralize(counts.DEADLINE, 'afat sot', 'afate sot'),
    counts.LATE > 0 && `${counts.LATE} me vonesë`,
    counts.ALERT > 0 && `${counts.ALERT} për kujdes`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
};

/**
 * "Punët e sotme": what Edon has to do today, in four groups: the plan
 * by hour, the stage deadlines that fall today, the late projects to
 * chase (days late as a red number on the left), and "Kujdes": the
 * warnings not said elsewhere (missing stock, open issues…), each with
 * its short reason in the warning's colour.
 */
const TodayWork = ({
  items,
  alerts,
}: {
  items: ITodayItem[];
  alerts: IProjectAlert[];
}) => {
  const lines: Line[] = [...items, ...extraAlerts(alerts, items)];
  const counts: Record<Source, number> = {
    EVENT: 0,
    DEADLINE: 0,
    LATE: 0,
    ALERT: 0,
  };
  for (const line of lines) counts[line.source] += 1;

  return (
    <Panel title='Punët e sotme' description={summary(counts)}>
      {lines.length === 0 ? (
        <EmptyState icon={IconMoodCheck} compact>
          Asgjë për sot: nuk ka plan, afate, vonesa apo paralajmërime.
        </EmptyState>
      ) : (
        <Box className='flex flex-col gap-5'>
          {GROUPS.filter((g) => counts[g.source] > 0).map((group) => (
            <Box key={group.source}>
              <SectionLabel className='mb-1.5'>
                {group.label} ({counts[group.source]})
              </SectionLabel>
              <Box component='ul' className='-mx-1.5 flex flex-col sm:mx-0'>
                {lines
                  .filter((item) => item.source === group.source)
                  .map((item) => (
                    <Box component='li' key={item.key}>
                      <Row item={item}>
                        <Lead item={item} />
                        <Box className='min-w-0 flex-1'>
                          <Text className='truncate text-lead font-bold text-default'>
                            {item.title}
                          </Text>
                          <Text
                            className={`truncate text-caption ${
                              item.level
                                ? `font-semibold ${TONE_TEXT_CLASSES[ALERT_LEVEL_LOOKS[item.level].tone]}`
                                : 'text-secondary'
                            }`}
                          >
                            {item.detail}
                          </Text>
                        </Box>
                      </Row>
                    </Box>
                  ))}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
};

export default TodayWork;
