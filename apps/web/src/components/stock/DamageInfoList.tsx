import { Box, Text } from '@mantine/core';
import { ReportPhotos, StatusPill } from '@/components/common';
import { DAMAGE_STATUS_LOOKS } from '@/config';
import type { IDamageReport } from '@/interfaces';
import { formatQuantity } from '@/utils';
import DamageTimeline from './DamageTimeline';

/**
 * Damage reports as information only (the engineer's view): each report
 * with its status, what was written and the photos, then its history
 * (reported → decided). Nothing opens and nothing can be decided here;
 * Besi decides in Stoku.
 */
const DamageInfoList = ({ reports }: { reports: IDamageReport[] }) => (
  <Box component='ul' className='flex flex-col gap-3'>
    {reports.map((r) => (
      <Box
        component='li'
        key={r.id}
        className='rounded-xl bg-surface p-4 ring-1 ring-line'
      >
        <Box className='flex flex-wrap items-center justify-between gap-2'>
          <Text className='text-sm font-semibold text-default'>
            {formatQuantity(r.quantity, r.product.unit)}
            {r.project && (
              <span className='font-normal text-secondary'>
                {' '}
                · {r.project.title}
              </span>
            )}
          </Text>
          <StatusPill look={DAMAGE_STATUS_LOOKS[r.status]} size='sm' />
        </Box>
        {r.description && (
          <Text className='mt-1 text-sm text-default'>{r.description}</Text>
        )}
        {r.photos.length > 0 && (
          <Box className='mt-3'>
            <ReportPhotos
              photos={r.photos.map((p) => ({ id: p.id, url: p.url }))}
            />
          </Box>
        )}
        <Box className='mt-3 border-t border-line pt-3'>
          <DamageTimeline report={r} />
        </Box>
      </Box>
    ))}
  </Box>
);

export default DamageInfoList;
