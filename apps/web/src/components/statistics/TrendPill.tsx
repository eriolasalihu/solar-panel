import { IconArrowDownRight, IconArrowUpRight } from '@tabler/icons-react';
import { cx } from '@/components/common/cx';
import type { Trend } from '@/hooks';

/**
 * "↗ 17%" against the period before: an arrow and a number, never colour
 * alone. Nothing before → "e re"; no change → "0%".
 */
const TrendPill = ({
  trend,
  onDark = false,
}: {
  trend: Trend;
  /** On the navy hero card. */
  onDark?: boolean;
}) => {
  const { change, current } = trend;
  const up = change === null ? current > 0 : change >= 0;
  const Arrow = up ? IconArrowUpRight : IconArrowDownRight;
  const text =
    change === null
      ? current > 0
        ? 'e re'
        : '0%'
      : `${Math.round(Math.abs(change) * 100)}%`;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
        onDark
          ? 'bg-on-navy/10 text-on-navy'
          : 'bg-surface text-default ring-1 ring-line',
      )}
      aria-label={`${up ? 'Rritje' : 'Rënie'} ${text} krahasuar me periudhën e kaluar`}
    >
      <Arrow size={14} aria-hidden />
      {text}
    </span>
  );
};

export default TrendPill;
