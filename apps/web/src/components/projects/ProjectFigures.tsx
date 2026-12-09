import { Box, Text } from '@mantine/core';
import { IconBolt, IconCurrencyEuro, type Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { cx } from '@/components/common';
import { useProjectActions } from '@/hooks';
import { formatEuro, formatKw } from '@/utils';

/** One tile: the value, its name, a line saying what it means. */
const Tile = ({
  icon: TileIcon,
  label,
  children,
  hint,
  danger = false,
  empty = false,
}: {
  icon: Icon;
  label: string;
  children: ReactNode;
  hint: string;
  danger?: boolean;
  empty?: boolean;
}) => (
  <Box
    className={cx(
      'relative min-w-0 rounded-xl px-3.5 py-2.5 ring-1',
      danger ? 'bg-danger-soft ring-danger-line' : 'bg-surface ring-line',
    )}
  >
    <span
      aria-hidden
      className={cx(
        'absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-md',
        danger
          ? 'bg-surface text-danger-fg'
          : 'bg-surface-muted text-secondary',
      )}
    >
      <TileIcon size={14} />
    </span>
    <Text
      component='dd'
      className={cx(
        'm-0 truncate pr-7 text-lg font-extrabold leading-tight tabular-nums',
        empty ? 'text-tertiary' : danger ? 'text-danger-fg' : 'text-default',
      )}
    >
      {empty ? '—' : children}
    </Text>
    <Text
      component='dt'
      className={cx(
        'truncate text-xs font-semibold',
        danger ? 'text-danger-fg' : 'text-default',
      )}
    >
      {label}
    </Text>
    <Text
      className={cx(
        'truncate text-[11.5px] leading-snug',
        danger ? 'text-danger-fg' : 'text-secondary',
      )}
    >
      {hint}
    </Text>
  </Box>
);

/**
 * The project's key numbers as tiles, after the Terreni design: power and
 * value, each with a line saying what it means. (Battery and the stage's
 * deadline were taken out; lateness shows in the header chips and banner.)
 */
const ProjectFigures = ({ className }: { className?: string }) => {
  const { project: p } = useProjectActions();
  return (
    <Box
      component='dl'
      aria-label='Shifrat e projektit'
      className={cx('m-0 grid grid-cols-2 gap-2.5 sm:gap-3', className)}
    >
      <Tile
        icon={IconBolt}
        label='Fuqia'
        empty={p.capacityKw == null}
        hint='Madhësia e sistemit solar'
      >
        {p.capacityKw != null && formatKw(p.capacityKw)}
      </Tile>
      <Tile
        icon={IconCurrencyEuro}
        label='Vlera'
        empty={p.valueEur == null}
        hint={p.valueEur == null ? 'Ende pa ofertë' : 'Vlera e kontratës'}
      >
        {p.valueEur != null && formatEuro(p.valueEur)}
      </Tile>
    </Box>
  );
};

export default ProjectFigures;
