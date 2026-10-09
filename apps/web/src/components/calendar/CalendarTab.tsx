import { Box } from '@mantine/core';
import { Callout } from '@/components/common';
import { CALENDAR_TEXT } from '@/config';
import type { CalendarState } from '@/hooks';
import type { ICalendarItem } from '@/interfaces';
import AgendaList from './AgendaList';
import CalendarToolbar from './CalendarToolbar';
import CategoryFilter from './CategoryFilter';
import DayPanel from './DayPanel';
import MonthGrid from './MonthGrid';
import WeekView from './WeekView';

type CalendarTabProps = {
  /** From useCalendarView; the page holds it so its "+" knows the day. */
  calendar: CalendarState;
  onAdd: (day: string) => void;
  onEdit: (item: ICalendarItem) => void;
};

/**
 * "Kalendari": the toolbar, the colour filter, then the month grid with
 * the selected day beside it, the week, or the list.
 */
const CalendarTab = ({ calendar, onAdd, onEdit }: CalendarTabProps) => {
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
      />
      <CategoryFilter
        counts={calendar.counts}
        hidden={calendar.hidden}
        onToggle={calendar.toggleCategory}
        onShowAll={calendar.showAll}
      />

      {calendar.error && (
        <Callout tone='danger' role='alert'>
          {CALENDAR_TEXT.loadError}
        </Callout>
      )}

      {view === 'month' && (
        <Box className='grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start'>
          <MonthGrid
            days={days}
            byDay={byDay}
            month={calendar.cursor}
            selected={selected}
            onSelect={select}
            loading={loading}
          />
          <DayPanel
            day={selected}
            items={byDay.get(selected) ?? []}
            onAdd={onAdd}
            onEdit={onEdit}
          />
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
