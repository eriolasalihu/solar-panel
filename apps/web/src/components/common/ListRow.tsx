import { Box, Text } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { Tone } from '@/config';
import ActionCard from './ActionCard';
import { cx } from './cx';

type ListRowProps = {
  /** Left: an IconTile, an avatar, a time. */
  leading?: ReactNode;
  title: ReactNode;
  /** One line under the title (place · detail). */
  meta?: ReactNode;
  /** Right: a StatusPill, a button. A chevron by default when the row opens something. */
  trailing?: ReactNode;
  /** A route to open; '#id' scrolls on the same screen. */
  to?: string;
  onClick?: () => void;
  /** A coloured left edge. */
  tone?: Tone;
  /** Screen-reader name when the visible title isn't enough. */
  'aria-label'?: string;
  className?: string;
};

/**
 * A tappable row of a list (agenda, project picker, notifications,
 * meetings): leading, title + meta, trailing chevron. At least 64px tall.
 */
const ListRow = ({
  leading,
  title,
  meta,
  trailing,
  to,
  onClick,
  tone,
  'aria-label': ariaLabel,
  className,
}: ListRowProps) => {
  const interactive = Boolean(to ?? onClick);
  const content = (
    <>
      {leading && <Box className='shrink-0'>{leading}</Box>}
      <Box className='min-w-0 flex-1'>
        <Text className='text-base font-semibold leading-snug text-default'>
          {title}
        </Text>
        {meta && (
          <Text component='div' className='mt-0.5 text-base text-secondary'>
            {meta}
          </Text>
        )}
      </Box>
      {trailing ??
        (interactive && (
          <IconChevronRight
            size={20}
            aria-hidden
            className='shrink-0 text-tertiary'
          />
        ))}
    </>
  );
  return (
    <ActionCard
      to={to}
      onClick={onClick}
      padding='none'
      tone={tone}
      aria-label={ariaLabel}
      className={cx(
        'flex min-h-[64px] w-full items-center gap-3 px-4 py-3',
        interactive && 'hover:bg-surface-hover',
        className,
      )}
    >
      {content}
    </ActionCard>
  );
};

export default ListRow;
