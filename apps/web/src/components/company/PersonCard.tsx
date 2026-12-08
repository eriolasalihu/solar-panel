import { Box, Text, UnstyledButton } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card, PersonAvatar, StatusPill, TagPill } from '@/components/common';
import { OVERLOADED_LOOK, TONE_CLASSES } from '@/config';
import { type IStructurePerson } from '@/interfaces';
import { formatDate } from '@/utils';

const PersonCard = ({
  person,
  selected,
  onSelect,
  profileHref,
  left = false,
  awayUntil = null,
}: {
  person: IStructurePerson;
  selected: boolean;
  onSelect: () => void;
  /**
   * With the employee profile on: the name links to the profile. The card
   * then is a box with a full-size select button behind its content, so the
   * link is not nested inside a button.
   */
  profileHref?: string;
  /** Marked "Larguar" on the profile. */
  left?: boolean;
  /** "Në pushim deri 9 Dhj": an approved absence covers today. */
  awayUntil?: string | null;
}) => {
  const body = (
    <>
      <Box className='flex items-start gap-3'>
        <PersonAvatar person={person} size={44} withTooltip={false} />
        <Box className='min-w-0'>
          <Box className='flex flex-wrap items-center gap-2'>
            {profileHref ? (
              <Link
                to={profileHref}
                className='pointer-events-auto relative truncate font-semibold text-default underline-offset-2 hover:text-primary-fg hover:underline'
              >
                {person.fullName}
              </Link>
            ) : (
              <Text className='truncate font-semibold text-default'>
                {person.fullName}
              </Text>
            )}
            {person.overloaded && (
              <StatusPill look={OVERLOADED_LOOK} size='sm' />
            )}
            {left && <TagPill label='Larguar' />}
            {!left && awayUntil && (
              <span
                className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE_CLASSES.primary}`}
              >
                Në pushim deri {formatDate(awayUntil, 'd MMM')}
              </span>
            )}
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
    </>
  );

  const look = {
    tone: person.overloaded ? ('warning' as const) : undefined,
    tinted: selected && person.overloaded,
    className: `w-full ${selected ? '!ring-2 !ring-primary' : ''}`,
  };

  if (!profileHref) {
    return (
      <Card
        component='button'
        type='button'
        onClick={onSelect}
        aria-pressed={selected}
        interactive
        {...look}
      >
        {body}
      </Card>
    );
  }

  return (
    <Card interactive {...look} className={`relative ${look.className}`}>
      <UnstyledButton
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Zgjidh ${person.fullName}`}
        className='absolute inset-0 rounded-[inherit]'
      />
      <Box className='pointer-events-none relative'>{body}</Box>
    </Card>
  );
};

export default PersonCard;
