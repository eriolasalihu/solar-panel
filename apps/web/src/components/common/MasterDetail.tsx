import { Box } from '@mantine/core';
import type { ReactNode } from 'react';
import Card from './Card';
import { cx } from './cx';

type MasterDetailProps = {
  /** The open item's panel (a DetailPanel); null shows `children` instead. */
  detail: ReactNode;
  /** The list's heading, e.g. "Produkti". */
  listTitle: string;
  /**
   * Filters and search, always above and always the same, open item or
   * not (filters left, search right). Phones hide it while an item is
   * open, as they show the item alone.
   */
  toolbar?: ReactNode;
  /** The narrow list beside the detail (a SelectList). */
  list: ReactNode;
  /** Under the list, e.g. a compact DpPagination. */
  listFooter?: ReactNode;
  /** With nothing open: the full-width view, usually filters and a DpTable. */
  children: ReactNode;
};

/**
 * THE list/detail layout: a full-width table first; a row click opens the
 * item in one card that splits in two — the list on the left (heading,
 * its own scroll) and the detail on the right. It fills the
 * screen's height, each side scrolling on its own. On phones the two take
 * turns. Keep the open id in the URL with `useOpenParam`.
 */
const MasterDetail = ({
  detail,
  listTitle,
  toolbar,
  list,
  listFooter,
  children,
}: MasterDetailProps) => {
  const view = detail ? (
    <Card
      padding='none'
      className='flex overflow-hidden lg:h-[calc(100dvh-7rem)] lg:min-h-[560px]'
    >
      <Box className='flex w-[320px] shrink-0 flex-col border-r border-line max-lg:hidden'>
        <Box className='bg-surface-muted px-4 py-2 text-sm font-semibold text-default'>
          {listTitle}
        </Box>
        <Box className='min-h-0 flex-1 overflow-y-auto'>{list}</Box>
        {listFooter}
      </Box>
      <Box className='flex min-w-0 flex-1 flex-col'>{detail}</Box>
    </Card>
  ) : (
    children
  );
  if (!toolbar) return <>{view}</>;
  return (
    <Box className='flex flex-col gap-4'>
      <Box className={cx(Boolean(detail) && 'max-lg:hidden')}>{toolbar}</Box>
      {view}
    </Box>
  );
};

export default MasterDetail;
