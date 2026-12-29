import { Box, Button, Tabs } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarEntryModal, CalendarTab } from '@/components/calendar';
import {
  BAR_TAB,
  BAR_TABS_LIST,
  DpPageHeader,
  TopBarCenterSlot,
} from '@/components/common';
import { MeetingNotesTab } from '@/components/meetings';
import { MyPhaseBars } from '@/features/fazat-reads/components';
import type { MeetingsTab } from '@/config';
import { useCalendarView, useMeetingsTab } from '@/hooks';
import type { ICalendarItem } from '@/interfaces';

/** The entry form: a new one on `day`, or an existing ENTRY to edit. */
type EntryForm = { day: string; item?: ICalendarItem };

// "Takimet": the company calendar, and the meeting-notes tool beside it.
// The calendar's state lives here so the header's "+" adds on the day
// that is selected in the grid.
/** Shorter names for the bar on a tablet. */
const SHORT: Partial<Record<MeetingsTab, string>> = { notes: 'Shënimet' };

const MeetingsPage = () => {
  const { tabs, tab, setTab } = useMeetingsTab();
  const calendar = useCalendarView();
  const [form, setForm] = useState<EntryForm | null>(null);

  const add = (day: string) => setForm({ day });

  // "+" adds on the selected day. From a tablet up it sits at the end of
  // the calendar's toolbar (short name below 1024); a phone keeps it in
  // the header, under the tabs.
  const addButton = (inToolbar: boolean) =>
    tab === 'calendar' ? (
      <Button
        aria-label='Shto në kalendar'
        leftSection={<IconPlus size={18} aria-hidden />}
        onClick={() => add(calendar.selected)}
        className={inToolbar ? 'shrink-0' : undefined}
      >
        {inToolbar ? (
          <>
            <span className='max-lg:hidden'>Shto në kalendar</span>
            <span className='lg:hidden'>Shto</span>
          </>
        ) : (
          'Shto në kalendar'
        )}
      </Button>
    ) : undefined;

  // From a tablet up the two parts sit in the dark bar's middle, like
  // Terreni's and Ofertat's; a phone keeps them under the title.
  const barCenter = useContext(TopBarCenterSlot);
  const tabList = (inBar: boolean) => (
    <Tabs.List
      aria-label='Pjesët e Takimeve'
      className={inBar ? BAR_TABS_LIST : 'sm:ml-3'}
    >
      {tabs.map(({ value, label, icon: TabIcon }) => (
        <Tabs.Tab
          key={value}
          value={value}
          className={inBar ? BAR_TAB : undefined}
          leftSection={
            <TabIcon
              size={inBar ? 16 : 18}
              aria-hidden
              className={inBar ? 'max-lg:hidden' : undefined}
            />
          }
        >
          {inBar && SHORT[value] ? (
            <>
              <span className='max-lg:hidden'>{label}</span>
              <span className='lg:hidden'>{SHORT[value]}</span>
            </>
          ) : (
            label
          )}
        </Tabs.Tab>
      ))}
    </Tabs.List>
  );

  return (
    <>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as MeetingsTab)}
      >
        {/* The page's band above the content. From a tablet up the bar
            names the page and holds the tabs, so the band gives up its box
            (the h1 stays for screen readers). */}
        <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 md:contents'>
          <DpPageHeader
            title='Takimet'
            aside={barCenter ? undefined : tabList(false)}
            action={barCenter ? undefined : addButton(false)}
          />
        </Box>
        {barCenter && createPortal(tabList(true), barCenter)}
        <Tabs.Panel value='calendar'>
          {/* Fazat dhe përgjegjësit: my phases as bars over these days. */}
          <MyPhaseBars
            from={calendar.days[0] ?? ''}
            to={calendar.days[calendar.days.length - 1] ?? ''}
          />
          <CalendarTab
            calendar={calendar}
            onAdd={add}
            onEdit={(item) => setForm({ day: item.date, item })}
            action={barCenter ? addButton(true) : undefined}
          />
        </Tabs.Panel>
        {/* Kept mounted (Tabs' default), so typed notes survive a look
            at the calendar. */}
        <Tabs.Panel value='notes'>
          <MeetingNotesTab />
        </Tabs.Panel>
      </Tabs>

      <CalendarEntryModal
        opened={form !== null}
        onClose={() => setForm(null)}
        day={form?.day ?? calendar.selected}
        item={form?.item}
      />
    </>
  );
};

export default MeetingsPage;
