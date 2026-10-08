import { Box, Text } from '@mantine/core';
import { Card, PersonAvatar, StatusPill, TagPill } from '@/components/common';
import { OVERLOADED_LOOK } from '@/config';
import { type IStructurePerson } from '@/interfaces';

const PersonCard = ({
  person,
  selected,
  onSelect,
}: {
  person: IStructurePerson;
  selected: boolean;
  onSelect: () => void;
}) => (
  <Card
    component='button'
    type='button'
    onClick={onSelect}
    aria-pressed={selected}
    interactive
    tone={person.overloaded ? 'warning' : undefined}
    tinted={selected && person.overloaded}
    className={`w-full ${selected ? '!ring-2 !ring-primary' : ''}`}
  >
    <Box className='flex items-start gap-3'>
      <PersonAvatar person={person} size={44} withTooltip={false} />
      <Box className='min-w-0'>
        <Box className='flex flex-wrap items-center gap-2'>
          <Text className='truncate font-semibold text-default'>
            {person.fullName}
          </Text>
          {person.overloaded && <StatusPill look={OVERLOADED_LOOK} size='sm' />}
        </Box>
        <Text className='text-sm text-secondary'>{person.role}</Text>
        <Box className='mt-2 flex flex-wrap gap-1.5'>
          {person.roles.map((r) => (
            <TagPill key={r.id} label={r.name} />
          ))}
          {person.roles.length === 0 && (
            <span className='text-xs text-secondary'>Ende pa role</span>
          )}
        </Box>
      </Box>
    </Box>
    <Box className='mt-4 flex gap-6 border-t border-line pt-3'>
      {[
        [person.openTasks, 'detyra të hapura'],
        [person.openDeals, 'projekte'],
        [person.phasesLed, 'faza të udhëhequra'],
      ].map(([value, label]) => (
        <Box key={label}>
          <Text className='text-lg font-semibold leading-tight text-default'>
            {value}
          </Text>
          <Text className='text-xs text-secondary'>{label}</Text>
        </Box>
      ))}
    </Box>
  </Card>
);

export default PersonCard;
