import { Box, ScrollArea, Text } from '@mantine/core';
import { Card, EmptyState } from '@/components/common';
import type { IMeeting } from '@/interfaces';
import { formatDate } from '@/utils';

type MeetingListProps = {
  meetings: IMeeting[];
  loading: boolean;
  selectedId: number | undefined;
  onSelect: (id: number) => void;
};

// Saved meetings, newest first. A row on phones, a column from `lg` up.
const MeetingList = ({
  meetings,
  loading,
  selectedId,
  onSelect,
}: MeetingListProps) => (
  <ScrollArea.Autosize mah={560} type='auto'>
    <Box className='flex gap-2 lg:flex-col'>
      {loading && (
        <Text className='text-sm text-secondary'>Duke u ngarkuar…</Text>
      )}
      {!loading && meetings.length === 0 && (
        <EmptyState compact className='w-full'>
          Ende nuk ka takime.
        </EmptyState>
      )}
      {meetings.map((m) => (
        <Card
          key={m.id}
          component='button'
          type='button'
          padding='none'
          interactive
          // The open meeting: primary tint and edge.
          tone={m.id === selectedId ? 'primary' : undefined}
          tinted={m.id === selectedId}
          onClick={() => onSelect(m.id)}
          aria-pressed={m.id === selectedId}
          className='min-w-[180px] px-3 py-2.5 lg:min-w-0'
        >
          <Text className='truncate text-sm font-semibold text-default'>
            {m.title}
          </Text>
          <Text className='text-xs text-secondary'>
            {formatDate(m.heldAt, 'd MMM yyyy')}
            {m.createdBy && `, ${m.createdBy.fullName}`}
          </Text>
        </Card>
      ))}
    </Box>
  </ScrollArea.Autosize>
);

export default MeetingList;
