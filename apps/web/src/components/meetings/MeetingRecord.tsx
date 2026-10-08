import { ActionIcon, Box, Group, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { PersonAvatar, SectionLabel, TagPill } from '@/components/common';
import TaskList from '@/components/work/TaskList';
import { type IMeeting } from '@/interfaces';
import { formatDate } from '@/utils';

/** A saved meeting, read-only, with its tasks still tickable. */
const MeetingRecord = ({
  meeting,
  onDelete,
}: {
  meeting: IMeeting;
  onDelete: () => void;
}) => (
  <Box className='flex flex-col gap-4'>
    <Box className='flex items-start justify-between gap-3'>
      <Box>
        <Text className='text-lg font-semibold text-default'>
          {meeting.title}
        </Text>
        <Text className='text-sm text-secondary'>
          {formatDate(meeting.heldAt, 'EEEE d MMMM yyyy')}
          {meeting.createdBy &&
            ` · regjistruar nga ${meeting.createdBy.fullName}`}
        </Text>
      </Box>
      <ActionIcon
        variant='subtle'
        color='danger'
        aria-label='Fshi takimin'
        onClick={onDelete}
      >
        <IconTrash size={16} />
      </ActionIcon>
    </Box>
    <Group gap='xs'>
      {meeting.project && (
        <TagPill label={meeting.project.title} tone='primary' />
      )}
      {meeting.attendees.map((a) => (
        <PersonAvatar key={a.id} person={a} size={24} />
      ))}
    </Group>
    {meeting.summary && (
      <Box>
        <SectionLabel className='mb-1'>Përmbledhja</SectionLabel>
        <Text className='whitespace-pre-wrap text-sm text-default'>
          {meeting.summary}
        </Text>
      </Box>
    )}
    <Box>
      <SectionLabel className='mb-1'>Vendimet</SectionLabel>
      {meeting.decisions.length ? (
        <Box component='ul' className='list-disc pl-5 text-sm text-default'>
          {meeting.decisions.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </Box>
      ) : (
        <Text className='text-sm text-secondary'>
          Nuk ka vendime të regjistruara.
        </Text>
      )}
    </Box>
    <Box>
      <SectionLabel className='mb-1'>Hapat e veprimit</SectionLabel>
      <TaskList
        tasks={meeting.tasks}
        readOnly
        emptyText='Nuk ka hapa veprimi.'
      />
    </Box>
  </Box>
);

export default MeetingRecord;
