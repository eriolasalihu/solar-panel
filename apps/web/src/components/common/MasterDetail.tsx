import { Box } from '@mantine/core';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
 * its own scroll) and the detail on the right. From `lg` up it fills the
 * screen from where it starts down to the bottom (whatever sits above
 * it: a title, tabs, filters), each side scrolling on its own. On phones the two take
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
  const cardRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const open = Boolean(detail);

  // From the card's top on the page (not the screen, so a scrolled page
  // gives the same answer) to the screen's bottom, less the page's own
  // bottom padding (read from the page box, not guessed): so the page
  // never scrolls just for the card. Only from `lg` (the class), so the
  // number is ignored on smaller screens.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const fit = () => {
      const el = cardRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const page = el.closest('main')?.firstElementChild;
      const padding = page
        ? parseFloat(getComputedStyle(page).paddingBottom) || 0
        : 24;
      setHeight(Math.max(560, Math.floor(window.innerHeight - top - padding)));
    };
    fit();
    // Again whenever the page moves under it: something above loading late
    // (photos, a banner) pushes the card down.
    const page = cardRef.current?.closest('main')?.firstElementChild;
    const observer = new ResizeObserver(fit);
    if (page) observer.observe(page);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [open]);

  const view = detail ? (
    <Card
      ref={cardRef}
      padding='none'
      className='flex overflow-hidden lg:h-[var(--md-h)]'
      style={height ? { '--md-h': `${height}px` } : undefined}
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
