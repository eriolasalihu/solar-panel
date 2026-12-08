import { Box } from '@mantine/core';
import { cx } from '@/components/common';
import type { LeavePayload } from '../../api/employeeProfile';
import { ABSENCE_LOOK, formatNumber } from '../../shared/leaveText';

export const Counters = ({ leave }: { leave: LeavePayload }) => {
  const b = leave.balance;
  const items = [
    {
      label: 'Pushim vjetor',
      n: formatNumber(b.annual.left),
      unit: 'ditë të mbetura',
      sub: `${formatNumber(b.annual.used)} të përdorura nga ${formatNumber(b.annual.total)}${b.annual.pending ? ` · ${b.annual.pending} në pritje` : ''}`,
      dot: ABSENCE_LOOK.VJETOR.dot,
    },
    {
      label: 'Pushim mjekësor',
      n: String(b.sick.used),
      unit: `nga ${b.sick.of} ditë`,
      sub: 'me pagesë 100%',
      dot: ABSENCE_LOOK.MJEKESOR.dot,
    },
    {
      label: 'Leje personale',
      n: String(b.leje),
      unit: 'ditë',
      sub: 'me pagesë, sipas ligjit',
      dot: ABSENCE_LOOK.LEJE.dot,
    },
    {
      label: 'Pa pagesë',
      n: String(b.unpaid),
      unit: 'ditë',
      sub: 'me marrëveshje',
      dot: ABSENCE_LOOK.PA_PAGESE.dot,
    },
  ];
  return (
    <Box className='grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-6 gap-y-4 pt-4'>
      {items.map((c) => (
        <Box key={c.label}>
          <Box className='flex items-center gap-2 text-[13.5px] font-semibold text-secondary'>
            <span
              aria-hidden
              className={cx('h-2.5 w-2.5 rounded-[3px]', c.dot)}
            />
            {c.label}
          </Box>
          <Box className='mt-2 flex items-baseline gap-1.5'>
            <span className='text-[28px] font-bold leading-none text-default'>
              {c.n}
            </span>
            <span className='text-[13.5px] text-secondary'>{c.unit}</span>
          </Box>
          <Box className='mt-1.5 text-[12.5px] text-secondary'>{c.sub}</Box>
        </Box>
      ))}
    </Box>
  );
};
