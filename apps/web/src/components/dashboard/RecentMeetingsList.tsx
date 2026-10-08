import { Box } from '@mantine/core';
import { EmptyState, ListRow } from '@/components/common';
import type { IMeeting } from '@/interfaces';
import { formatDate, pluralize } from '@/utils';

const RecentMeetingsList = ({ meetings }: { meetings: IMeeting[] }) => {
  if (meetings.length === 0) return <EmptyState>Ende pa takime.</EmptyState>;
  return (
    <Box className='flex flex-col gap-2'>
      {meetings.map((meeting) => (
        <ListRow
          key={meeting.id}
          title={<span className='block truncate'>{meeting.title}</span>}
          meta={
            <>
              {formatDate(meeting.heldAt, 'd MMM yyyy')}
              {meeting.tasks.length > 0 &&
                ` · ${pluralize(meeting.tasks.length, 'detyrë', 'detyra')}`}
            </>
          }
        />
      ))}
    </Box>
  );
};

export default RecentMeetingsList;
