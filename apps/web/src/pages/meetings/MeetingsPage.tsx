import { Box, Button, Tabs } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { CalendarEntryModal, CalendarTab } from '@/components/calendar';
import { DpPageHeader } from '@/components/common';
import { MeetingNotesTab } from '@/components/meetings';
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

  const current = tabs.find((t) => t.value === tab);
  const add = (day: string) => setForm({ day });

  return (
    <>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as MeetingsTab)}
        classNames={{
          list: '!flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          tab: 'min-h-[44px] whitespace-nowrap px-3 text-sm font-medium text-secondary data-[active=true]:text-primary-fg',
        }}
      >
        {/* The page's band, white from edge to edge above the content. */}
        <Box className='-mx-4 -mt-4 mb-4 bg-surface px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <DpPageHeader
            title='Takimet'
            description={current?.intro}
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
          <Tabs.List mt='md'>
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
        </Box>
        <Tabs.Panel value='calendar'>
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
