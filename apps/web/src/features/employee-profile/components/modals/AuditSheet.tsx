import { Box, SegmentedControl, Skeleton, Text } from '@mantine/core';
import { useState } from 'react';
import { Sheet } from '@/components/common';
import { formatDate } from '@/utils';
import { useProfileAudit } from '../../queries';
import { type Close } from '../../shared/form';

/** The history's areas, by the audit row's action prefix. */
const AUDIT_AREAS = [
  { value: 'all', label: 'Të gjitha', prefixes: [] },
  {
    value: 'work',
    label: 'Punësimi',
    prefixes: ['contract.', 'annex.', 'duties.', 'header.', 'status.'],
  },
  { value: 'leave', label: 'Pushimet', prefixes: ['absence.', 'leave.'] },
  { value: 'pay', label: 'Paga', prefixes: ['salary.', 'bonus.', 'pay.'] },
  {
    value: 'personal',
    label: 'Personale',
    prefixes: ['personal.', 'education.', 'certificate.'],
  },
  { value: 'docs', label: 'Dokumentet', prefixes: ['document.'] },
] as const;

type AuditArea = (typeof AUDIT_AREAS)[number]['value'];

export const AuditSheet = ({
  opened,
  onClose,
  employeeId,
}: Close & { employeeId: number }) => {
  const { data, isLoading } = useProfileAudit(employeeId, opened);
  const [area, setArea] = useState<AuditArea>('all');
  const prefixes: readonly string[] =
    AUDIT_AREAS.find((a) => a.value === area)?.prefixes ?? [];
  const rows = (data ?? []).filter(
    (r) => !prefixes.length || prefixes.some((p) => r.action.startsWith(p)),
  );
  return (
    <Sheet
      opened={opened}
      onClose={onClose}
      title='Historiku i profilit'
      size='lg'
    >
      <SegmentedControl
        aria-label='Pjesa e profilit'
        fullWidth
        size='xs'
        className='mb-3'
        data={AUDIT_AREAS.map(({ value, label }) => ({ value, label }))}
        value={area}
        onChange={(v) => setArea(v as AuditArea)}
      />
      {isLoading ? (
        <Skeleton height={160} />
      ) : !rows.length ? (
        <Text className='text-sm text-secondary'>
          {data?.length
            ? 'Asnjë ndryshim në këtë pjesë.'
            : 'Ende pa ndryshime.'}
        </Text>
      ) : (
        <Box component='ol' className='m-0 flex list-none flex-col p-0'>
          {rows.map((row) => (
            <Box
              component='li'
              key={row.id}
              className='flex flex-col gap-0.5 border-b border-line py-3 last:border-b-0'
            >
              <Text className='text-body font-semibold text-default'>
                {row.detail}
              </Text>
              <Text className='text-caption text-secondary'>
                {row.by ?? 'Aplikacioni'} ·{' '}
                {formatDate(row.at, 'd MMM yyyy, HH:mm').toLowerCase()}
              </Text>
            </Box>
          ))}
        </Box>
      )}
    </Sheet>
  );
};
