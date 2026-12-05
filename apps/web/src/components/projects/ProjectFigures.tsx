import { Box, Text } from '@mantine/core';
import {
  IconBattery3,
  IconBolt,
  IconCalendarDue,
  IconCurrencyEuro,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { cx } from '@/components/common';
import { useProjectActions } from '@/hooks';
import { formatDate, formatEuro, formatKw } from '@/utils';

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
 * The project's key numbers as tiles, after the Terreni design: power,
 * value, battery and the stage's deadline (a red tile when late), each
 * with a line saying what it means. Four in a row, two on a phone.
 */
const ProjectFigures = ({ className }: { className?: string }) => {
  const { project: p } = useProjectActions();
  const late = p.daysLate > 0;

  return (
    <Box
      component='dl'
      aria-label='Shifrat e projektit'
      className={cx(
        'm-0 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4',
        className,
      )}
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
      <Tile
        icon={IconBattery3}
        label='Bateria'
        empty={p.batteryKwh == null}
        hint={p.batteryKwh == null ? 'Pa bateri' : 'Ruajtja e energjisë'}
      >
        {p.batteryKwh != null && `${p.batteryKwh} kWh`}
      </Tile>
      <Tile
        icon={IconCalendarDue}
        label='Afati i fazës'
        danger={late}
        empty={!p.stageDueAt}
        hint={
          late
            ? `${p.daysLate} ditë vonesë`
            : p.stageDueAt
              ? 'Deri kur mbyllet kjo fazë'
              : 'Nuk është vendosur'
        }
      >
        {p.stageDueAt && formatDate(p.stageDueAt, 'd MMM yyyy')}
      </Tile>
    </Box>
  );
};

export default ProjectFigures;
