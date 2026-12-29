import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Callout, cx } from '@/components/common';
import { CALENDAR_TEXT } from '@/config';
import type { CalendarState } from '@/hooks';
import type { ICalendarItem } from '@/interfaces';
import {
  AgendaList,
  CalendarToolbar,
  CategoryFilter,
  DayPanel,
  DeliveryCard,
  LateCard,
  MonthGrid,
  WeekView,
} from '@/components/calendar';

type CalendarTabProps = {
  /** From useCalendarView; the page holds it so its "+" knows the day. */
  calendar: CalendarState;
  onAdd: (day: string) => void;
  onEdit: (item: ICalendarItem) => void;
  /** The page's "add" button, at the end of the toolbar. */
  action?: ReactNode;
};

/** Every item of the shown range once (multi-day items sit on many days). */
const uniqueItems = (byDay: Map<string, ICalendarItem[]>) => {
  const seen = new Map<string, ICalendarItem>();
  byDay.forEach((list) => list.forEach((i) => seen.set(i.key, i)));
  return [...seen.values()];
};

/** What the grid's marks mean. */
const LEGEND: { mark: string; label: string }[] = [
  { mark: 'h-2.5 w-2.5 rounded-full bg-primary', label: 'Takim' },
  {
    mark: 'h-2.5 w-6 rounded-full bg-navy',
    label: 'Punë në terren (shiriti = sa ditë zgjat)',
  },
  { mark: 'h-2.5 w-2.5 rounded-full bg-warning-solid', label: 'Afat' },
  { mark: 'h-2.5 w-2.5 rounded-full bg-danger-solid', label: '! me vonesë' },
  { mark: 'h-2.5 w-2.5 rounded-full bg-line-strong', label: '✓ e kryer' },
  { mark: 'h-2.5 w-2.5 rounded-full bg-info-solid', label: 'Mall që vjen' },
];

const Legend = () => (
  <Box className='hidden flex-wrap items-center gap-x-5 gap-y-2 px-2 sm:flex'>
    {LEGEND.map(({ mark, label }) => (
      <Text
        key={label}
        component='span'
        className='flex items-center gap-2 text-sub text-secondary'
      >
        <span aria-hidden className={cx('shrink-0', mark)} />
        {label}
      </Text>
    ))}
  </Box>
);

/**
 * "Kalendari": the toolbar, the colour filter, then the month grid with
 * the selected day beside it, the week, or the list.
 */
const CalendarTab = ({ calendar, onAdd, onEdit, action }: CalendarTabProps) => {
  const { view, days, byDay, selected, select, loading } = calendar;

  return (
    <Box className='flex flex-col gap-4'>
      <CalendarToolbar
        title={calendar.title}
        view={view}
        onView={calendar.setView}
        onPrevious={calendar.previous}
        onNext={calendar.next}
        onToday={calendar.today}
        fetching={calendar.fetching && !loading}
        action={action}
      >
        <CategoryFilter
          counts={calendar.counts}
          hidden={calendar.hidden}
          onToggle={calendar.toggleCategory}
          onShowAll={calendar.showAll}
        />
      </CalendarToolbar>

      {calendar.error && (
        <Callout tone='danger' role='alert'>
          {CALENDAR_TEXT.loadError}
        </Callout>
      )}

      {view === 'month' && (
        <Box className='grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start'>
          <Box className='flex min-w-0 flex-col gap-3'>
            <MonthGrid
              days={days}
              byDay={byDay}
              month={calendar.cursor}
              selected={selected}
              onSelect={select}
              loading={loading}
            />
            <Legend />
          </Box>
          <Box className='flex flex-col gap-4'>
            <DayPanel
              day={selected}
              items={byDay.get(selected) ?? []}
              onAdd={onAdd}
              onEdit={onEdit}
            />
            <LateCard items={uniqueItems(byDay)} onEdit={onEdit} />
            <DeliveryCard items={uniqueItems(byDay)} onEdit={onEdit} />
          </Box>
        </Box>
      )}
      {view === 'week' && (
        <WeekView
          days={days}
          byDay={byDay}
          selected={selected}
          onSelect={select}
          onEdit={onEdit}
          loading={loading}
        />
      )}
      {view === 'list' && (
        <AgendaList
          days={days}
          byDay={byDay}
          onEdit={onEdit}
          loading={loading}
        />
      )}
    </Box>
  );
};

export default CalendarTab;
