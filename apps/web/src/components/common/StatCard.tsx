import { Box, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconChevronRight,
  type Icon,
} from '@tabler/icons-react';
import type { ReactElement, ReactNode } from 'react';
import { TONE_TEXT_CLASSES, type Tone } from '@/config';
import { ActionCard, cx, IconTile } from '@/components/common';

type StatCardLayout = 'stack' | 'inline' | 'compact' | 'tile';

type StatCardProps = {
  /** What the number counts, e.g. "Duhen porositur". */
  label: ReactNode;
  value: ReactNode;
  /** Shown in an IconTile of the tone: a Tabler icon component or element ('stack'/'inline'). */
  icon?: Icon | ReactElement;
  /** A short sentence under the value ('stack'/'inline'). */
  note?: ReactNode;
  /** Colour of the icon tile, the edge and (with colorValue) the number. */
  tone?: Tone;
  /** Draws attention: tinted background and coloured left edge in `tone`. */
  highlight?: boolean;
  /** Writes the value in the tone's colour (e.g. "1 vonohet" in danger). */
  colorValue?: boolean;
  /**
   * 'stack' (default): label row, big number, note. 'inline': icon left,
   * small label over the number. 'compact': the number over a short label,
   * for narrow rows of three tiles on a phone. 'tile': the admin KPI card —
   * the icon square, the label, the big number and a note, top to bottom.
   */
  layout?: StatCardLayout;
  /** A route, or '#id' to jump to a block on the same screen. */
  to?: string;
  onClick?: () => void;
  /** With `to`/`onClick`: the link's words under the tile, e.g. "Hap «Kërkesat»" ('stack'). */
  linkLabel?: string;
  className?: string;
};

/** A highlighted tile: the whole card takes its tone's soft tint. */
const TILE_TINT: Record<Tone, string> = {
  primary: '!bg-primary-soft',
  accent: '!bg-accent-soft',
  success: '!bg-success-soft',
  warning: '!bg-warning-soft',
  danger: '!bg-danger-soft',
  info: '!bg-info-soft',
  neutral: '!bg-neutral-soft',
};

const Chevron = ({ size }: { size: number }) => (
  <IconChevronRight
    size={size}
    aria-hidden
    className='shrink-0 text-tertiary'
  />
);

/**
 * One KPI / stat tile. Use it for every number-with-a-label summary (stat
 * rows atop pages, dashboard KPIs, "Sot" counts); with `to`/`onClick` the
 * whole tile opens the list behind the number.
 */
const StatCard = ({
  label,
  value,
  icon,
  note,
  tone = 'primary',
  highlight = false,
  colorValue = false,
  layout = 'stack',
  to,
  onClick,
  linkLabel,
  className,
}: StatCardProps) => {
  const interactive = Boolean(to ?? onClick);
  const isTile = layout === 'tile';
  // A highlighted tile is tinted whole: a white icon square, and the
  // label, the number and the note in the tone's colour.
  const tinted = isTile && highlight;
  const valueClass =
    colorValue || (isTile && highlight)
      ? TONE_TEXT_CLASSES[tone]
      : 'text-default';

  let content: ReactNode;
  if (isTile) {
    content = (
      <Box className='flex min-w-0 flex-col'>
        <Box className='flex items-center gap-2.5'>
          {icon && (
            <IconTile
              icon={icon}
              tone={tone}
              className={cx(
                '!h-8 !w-8 shrink-0 !rounded-[10px]',
                tinted && '!bg-surface',
              )}
            />
          )}
          <Text
            className={cx(
              'min-w-0 truncate text-sub font-medium',
              tinted ? TONE_TEXT_CLASSES[tone] : 'text-secondary',
            )}
          >
            {label}
          </Text>
        </Box>
        <Text
          className={cx(
            // A phone's half-width tile: smaller, and the amount on one line.
            'mt-2 whitespace-nowrap text-[18px] font-extrabold leading-none tracking-tight tabular-nums sm:text-[28px] sm:tracking-normal',
            valueClass,
          )}
        >
          {value}
        </Text>
        {note && (
          <Text
            className={cx(
              'mt-1.5 line-clamp-1 text-caption',
              tinted ? TONE_TEXT_CLASSES[tone] : 'text-secondary',
            )}
          >
            {note}
          </Text>
        )}
      </Box>
    );
  } else if (layout === 'compact') {
    content = (
      <Box className='min-w-0'>
        <Text
          className={cx(
            'text-3xl font-bold leading-tight tabular-nums',
            valueClass,
          )}
        >
          {value}
        </Text>
        <Box className='flex items-center justify-between gap-1'>
          <Text className='min-w-0 text-base leading-snug text-default'>
            {label}
          </Text>
          {interactive && <Chevron size={18} />}
        </Box>
      </Box>
    );
  } else if (layout === 'inline') {
    content = (
      <Box className='flex min-w-0 items-center gap-3'>
        {icon && <IconTile icon={icon} tone={tone} />}
        <Box className='min-w-0'>
          <Text className='truncate text-xs text-secondary'>{label}</Text>
          <Text
            className={cx(
              'truncate text-xl font-semibold leading-tight tabular-nums',
              valueClass,
            )}
          >
            {value}
          </Text>
          {note && (
            <Text className='truncate text-xs text-tertiary'>{note}</Text>
          )}
        </Box>
      </Box>
    );
  } else {
    content = (
      <Box className='flex h-full min-w-0 flex-col gap-1'>
        <Box className='flex items-center gap-2'>
          {icon && <IconTile icon={icon} tone={tone} size='sm' />}
          <Text className='min-w-0 flex-1 text-base font-semibold leading-snug text-default'>
            {label}
          </Text>
          {interactive && !linkLabel && <Chevron size={18} />}
        </Box>
        <Text
          className={cx(
            'text-3xl font-bold leading-tight tabular-nums',
            valueClass,
          )}
        >
          {value}
        </Text>
        {note && (
          <Text className='line-clamp-2 text-sm text-secondary'>{note}</Text>
        )}
        {linkLabel && (
          <Text className='mt-auto flex items-center gap-1 pt-2 text-sm font-medium text-primary-fg'>
            {linkLabel}
            <IconArrowRight size={18} aria-hidden />
          </Text>
        )}
      </Box>
    );
  }

  return (
    <ActionCard
      to={to}
      onClick={onClick}
      padding={isTile ? 'none' : 'sm'}
      tone={highlight && !isTile ? tone : undefined}
      tinted={highlight && !isTile}
      className={cx(
        'h-full',
        isTile &&
          'p-4 transition-transform duration-150 hover:-translate-y-0.5',
        tinted && cx('!shadow-none dark:!ring-transparent', TILE_TINT[tone]),
        className,
      )}
    >
      {content}
    </ActionCard>
  );
};

export default StatCard;
