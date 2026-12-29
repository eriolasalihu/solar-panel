import { SegmentedControl } from '@mantine/core';
import {
  IconBuildingBank,
  IconBuildingWarehouse,
  IconTruck,
  type Icon,
} from '@tabler/icons-react';
import { cx } from '@/components/common';

export type StockKind = 'normal' | 'customs' | 'transport';

export const STOCK_KINDS: { value: StockKind; label: string; icon: Icon }[] = [
  { value: 'normal', label: 'Normal', icon: IconBuildingWarehouse },
  { value: 'customs', label: 'Doganor', icon: IconBuildingBank },
  { value: 'transport', label: 'Transporti', icon: IconTruck },
];

/** ?stoku=… for each kind ("normal" has none). */
export const KIND_PARAM: Record<StockKind, string | null> = {
  normal: null,
  customs: 'doganor',
  transport: 'transporti',
};

type KindSwitchProps = {
  kinds: typeof STOCK_KINDS;
  kind: StockKind;
  onChange: (kind: StockKind) => void;
  /** In the dark top bar (from a tablet up), else on the phone's band. */
  inBar?: boolean;
};

/** Which stock: the open one white, the others light on navy. */
const StockKindSwitch = ({
  kinds,
  kind,
  onChange,
  inBar = false,
}: KindSwitchProps) => (
  <SegmentedControl
    size='sm'
    radius={13}
    aria-label='Cili stok'
    // On a phone it takes the band's width, the three side by side.
    fullWidth={!inBar}
    classNames={{
      // Forced (!): Mantine's own track and label colours would
      // otherwise win and hide the closed ones on the navy.
      root: inBar
        ? '!bg-sidebar-hover p-1 ring-1 ring-on-sidebar/10'
        : '!bg-on-navy/15 max-sm:order-last max-sm:w-full sm:!w-auto',
      indicator: '!bg-surface',
      // The reference's switch has no thin lines between the closed ones.
      control: inBar ? 'before:!hidden' : undefined,
      label: cx(
        'py-1.5 !text-on-navy/80 hover:!text-on-navy data-[active]:!text-navy-fg',
        inBar ? 'px-3 lg:px-5' : 'px-2 sm:px-4',
      ),
    }}
    data={kinds.map(({ value, label, icon: KindIcon }) => ({
      value,
      label: (
        <span className='flex items-center justify-center gap-1.5 text-sm sm:gap-2'>
          <KindIcon
            size={16}
            aria-hidden
            // In the bar on a tablet the names alone, so it fits.
            className={cx('min-w-[16px] shrink-0', inBar && 'max-lg:hidden')}
          />
          {label}
        </span>
      ),
    }))}
    value={kind}
    onChange={(v) => onChange(v as StockKind)}
  />
);

export default StockKindSwitch;
