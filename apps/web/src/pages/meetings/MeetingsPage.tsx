import { Box, Button, Tabs } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { CalendarEntryModal, CalendarTab } from '@/components/calendar';
import { DpPageHeader } from '@/components/common';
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
const MeetingsPage = () => {
  const { tabs, tab, setTab } = useMeetingsTab();
  const calendar = useCalendarView();
  const [form, setForm] = useState<EntryForm | null>(null);

  const add = (day: string) => setForm({ day });

  return (
    <>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as MeetingsTab)}
      >
        {/* The page's band above the content. */}
        <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <DpPageHeader
            title='Takimet'
            aside={
              <Tabs.List className='sm:ml-3'>
                {tabs.map(({ value, label, icon: TabIcon }) => (
                  <Tabs.Tab
                    key={value}
                    value={value}
                    leftSection={<TabIcon size={18} aria-hidden />}
                  >
                    {label}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            }
            action={
              tab === 'calendar' ? (
                <Button
                  leftSection={<IconPlus size={18} aria-hidden />}
                  onClick={() => add(calendar.selected)}
                >
                  Shto në kalendar
                </Button>
              ) : undefined
            }
          />
        </Box>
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
