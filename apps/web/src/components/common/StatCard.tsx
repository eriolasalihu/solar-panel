import { Box, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconChevronRight,
  type Icon,
} from '@tabler/icons-react';
import type { ReactElement, ReactNode } from 'react';
import { TONE_SURFACE_CLASSES, TONE_TEXT_CLASSES, type Tone } from '@/config';
import ActionCard from './ActionCard';
import { cx } from './cx';
import IconTile from './IconTile';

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
   * label top-left, icon square top-right, the number under them, a note
   * and a soft circle of the tone in the corner.
   */
  layout?: StatCardLayout;
  /** A route, or '#id' to jump to a block on the same screen. */
  to?: string;
  onClick?: () => void;
  /** With `to`/`onClick`: the link's words under the tile, e.g. "Hap «Kërkesat»" ('stack'). */
  linkLabel?: string;
  className?: string;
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
  // A tile doesn't tint the card; a highlighted one colours its number.
  const valueClass =
    colorValue || (isTile && highlight)
      ? TONE_TEXT_CLASSES[tone]
      : 'text-default';

  let content: ReactNode;
  if (isTile) {
    content = (
      <Box className='relative flex min-h-[80px] flex-col'>
        <Box
          aria-hidden
          className={cx(
            'pointer-events-none absolute -bottom-10 -right-9 aspect-square h-24 rounded-full opacity-70',
            TONE_SURFACE_CLASSES[tone],
          )}
        />
        <Box className='relative z-[1] flex items-start justify-between gap-3'>
          <Text className='min-w-0 text-sm font-semibold text-secondary'>
            {label}
          </Text>
          {icon && <IconTile icon={icon} tone={tone} size='sm' />}
        </Box>
        <Text
          className={cx(
            'relative z-[1] mt-2 text-2xl font-bold leading-tight tabular-nums',
            valueClass,
          )}
        >
          {value}
        </Text>
        {note && (
          <Text className='relative z-[1] mt-1 truncate text-xs text-tertiary'>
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
      padding='sm'
      tone={highlight && !isTile ? tone : undefined}
      tinted={highlight && !isTile}
      className={cx(
        'h-full',
        isTile &&
          'relative overflow-hidden transition-transform duration-150 hover:-translate-y-0.5',
        className,
      )}
    >
      {content}
    </ActionCard>
  );
};

export default StatCard;
