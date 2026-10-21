import { Box, Divider, Pagination, Select, Text } from '@mantine/core';
import type { PaginationState } from '@/interfaces';
import { cx } from './cx';

const PAGE_SIZES = ['10', '20', '50'];

type DpPaginationProps = {
  pagination: PaginationState<unknown>;
  /** Under the narrow list of a MasterDetail: page size and pages only. */
  compact?: boolean;
  className?: string;
};

/**
 * The pages of a list: "Duke shfaqur 1–10 nga 15", how many per page, and
 * the page buttons. Under every DpTable that can grow; compact under a
 * MasterDetail's list. Hidden while the list is empty.
 */
const DpPagination = ({
  pagination: p,
  compact = false,
  className,
}: DpPaginationProps) => {
  if (p.total === 0) return null;

  const sizePicker = (
    <Select
      size='xs'
      aria-label='Sa për faqe'
      allowDeselect={false}
      data={PAGE_SIZES}
      value={String(p.pageSize)}
      onChange={(v) => v && p.setPageSize(Number(v))}
      className='w-[68px]'
      comboboxProps={{ withinPortal: true }}
    />
  );
  const pages = (
    <Pagination
      size='sm'
      radius='sm'
      total={p.pages}
      value={p.page}
      onChange={p.setPage}
      siblings={compact ? 0 : 1}
      boundaries={1}
      classNames={{ control: 'h-7 min-w-7 text-xs' }}
    />
  );

  if (compact) {
    return (
      <Box
        className={cx(
          'flex items-center justify-between gap-1 border-t border-line p-2',
          className,
        )}
      >
        {sizePicker}
        {pages}
      </Box>
    );
  }

  return (
    <Box
      className={cx(
        'flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface px-3 py-1.5 shadow-card ring-1 ring-line/60',
        className,
      )}
    >
      <Text className='text-xs text-secondary'>
        Duke shfaqur{' '}
        <span className='font-medium text-default'>
          {p.from}–{p.to}
        </span>{' '}
        nga <span className='font-medium text-default'>{p.total}</span>
      </Text>
      <Box className='flex items-center gap-2'>
        {sizePicker}
        <Text className='text-xs text-secondary'>për faqe</Text>
        <Divider orientation='vertical' className='mx-1 my-1' />
        {pages}
      </Box>
    </Box>
  );
};

export default DpPagination;
