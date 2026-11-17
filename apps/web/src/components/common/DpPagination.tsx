import { Box, Divider, Pagination, Select, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import type { PaginationState } from '@/interfaces';
import { cx } from '@/components/common';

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
 * MasterDetail's list. Hidden while the list is empty. On a phone one
 * line: "1–10 nga 34" and the pages (1 2 … 9), no page-size picker.
 */
const DpPagination = ({
  pagination: p,
  compact = false,
  className,
}: DpPaginationProps) => {
  const phone = !useMediaQuery('(min-width: 40em)', undefined, {
    getInitialValueInEffect: false,
  });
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
      radius={10}
      total={p.pages}
      value={p.page}
      onChange={p.setPage}
      siblings={compact || phone ? 0 : 1}
      boundaries={1}
      classNames={{ control: 'h-8 min-w-8 text-xs font-semibold' }}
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
        'flex items-center justify-between gap-2 rounded-card-sm bg-surface px-[18px] py-2.5 shadow-card sm:flex-wrap dark:ring-1 dark:ring-line',
        className,
      )}
    >
      <Text className='shrink-0 whitespace-nowrap text-xs text-secondary'>
        <span className='max-sm:hidden'>Duke shfaqur </span>
        <span className='font-medium text-default'>
          {p.from}–{p.to}
        </span>{' '}
        nga <span className='font-medium text-default'>{p.total}</span>
      </Text>
      <Box className='flex items-center gap-2'>
        {!phone && (
          <>
            {sizePicker}
            <Text className='text-xs text-secondary'>për faqe</Text>
            <Divider orientation='vertical' className='mx-1 my-1' />
          </>
        )}
        {pages}
      </Box>
    </Box>
  );
};

export default DpPagination;
