import { ActionIcon, Box, Tooltip } from '@mantine/core';
import { IconSchool, IconX } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import type { ProfilePayload } from '../../api/employeeProfile';
import type { CancelTarget } from '../modals';
import { SquarePill } from '../ui';

type Education = NonNullable<ProfilePayload['personal']>['education'][number];

/** One diploma; the first one carries whether the paper is uploaded. */
export const EducationRow = ({
  ed,
  first,
  diplomaUploaded,
  canCancel,
  onCancel,
}: {
  ed: Education;
  first: boolean;
  diplomaUploaded: boolean;
  canCancel: boolean;
  onCancel: (target: CancelTarget) => void;
}) => (
  <Box className='flex items-center gap-3.5 rounded-[14px] bg-surface-muted px-[18px] py-4'>
    <Box
      component='span'
      aria-hidden
      className={cx(
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
        TONE_CLASSES.primary,
      )}
    >
      <IconSchool size={22} stroke={1.8} />
    </Box>
    <Box component='span' className='flex min-w-0 flex-1 flex-col gap-[3px]'>
      <Box component='span' className='text-caption text-secondary'>
        Diploma
      </Box>
      <Box component='span' className='text-[15px] font-bold'>
        {[ed.degree, ed.field].filter(Boolean).join(' · ')}
      </Box>
      <Box component='span' className='text-sub text-secondary'>
        {[ed.school, ed.year].filter(Boolean).join(' · ')}
      </Box>
    </Box>
    {/* The diploma paper is one per person (Dokumentet). */}
    {first &&
      (diplomaUploaded ? (
        <SquarePill tone='success'>E ngarkuar</SquarePill>
      ) : (
        <SquarePill tone='danger'>Mungon</SquarePill>
      ))}
    {canCancel && (
      <Tooltip label='Anulo këtë rresht'>
        <ActionIcon
          variant='subtle'
          color='neutral'
          aria-label={`Anulo ${ed.degree}`}
          onClick={() =>
            onCancel({ what: 'education', id: ed.id, name: ed.degree })
          }
        >
          <IconX size={16} />
        </ActionIcon>
      </Tooltip>
    )}
  </Box>
);
