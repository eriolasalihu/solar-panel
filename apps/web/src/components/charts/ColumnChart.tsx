import { useElementSize } from '@mantine/hooks';
import { useState, type KeyboardEvent } from 'react';

export interface ColumnSeries {
  name: string;
  color: string;
}

interface ColumnGroup {
  label: string;
  tooltipTitle: string;
  /** One value per series, in the same order as `series`. */
  values: number[];
}

type ColumnChartProps = {
  data: ColumnGroup[];
  series: ColumnSeries[];
  /** Full value in the tooltip, e.g. "1 250,00 €". */
  formatValue: (v: number) => string;
  /** Short value on the y-axis, e.g. "15 mijë". */
  formatTick: (v: number) => string;
  height?: number;
};

const PAD = { top: 12, right: 8, bottom: 26, left: 56 };
// Theme variables, so the chart chrome follows light/dark mode.
const GRID = 'rgb(var(--c-line))';
const BAND = 'rgb(var(--c-surface-hover) / 0.8)';
const MAX_BAR = 24;
const GAP = 2;
const RADIUS = 6;

const niceMax = (max: number) => {
  if (max <= 0) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => max <= s * magnitude * 4)!;
  return Math.ceil(max / (step * magnitude)) * step * magnitude;
};

/** A column with a rounded top and a square base. */
const columnPath = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
};

// Grouped columns on one axis: one group per period, one column per series.
// Hovering or arrow-keying a group shows every series' value in a tooltip.
const ColumnChart = ({
  data,
  series,
  formatValue,
  formatTick,
  height = 240,
}: ColumnChartProps) => {
  const { ref, width } = useElementSize();
  const [active, setActive] = useState<number | null>(null);

  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const yMax = niceMax(Math.max(0, ...data.flatMap((d) => d.values)));
  const ticks = [0, 1, 2, 3, 4].map((i) => (yMax * i) / 4);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;

  const slot = data.length ? innerW / data.length : 0;
  const bar = Math.max(
    Math.min(MAX_BAR, (slot * 0.7 - GAP * (series.length - 1)) / series.length),
    2,
  );
  const groupW = bar * series.length + GAP * (series.length - 1);
  const groupX = (i: number) => PAD.left + i * slot + (slot - groupW) / 2;
  const labelEvery = slot < 34 ? 2 : 1;

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const last = data.length - 1;
    setActive((i) =>
      Math.min(
        Math.max((i ?? last) + (e.key === 'ArrowRight' ? 1 : -1), 0),
        last,
      ),
    );
  };

  const group = active === null ? null : data[active];
  const tooltipLeft =
    active === null
      ? 0
      : Math.min(Math.max(groupX(active) + groupW / 2, 90), width - 90);

  return (
    <div ref={ref} className='relative w-full' style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className='block outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary'
          role='img'
          aria-label={data
            .map(
              (d) =>
                `${d.tooltipTitle}: ${series.map((s, k) => `${s.name} ${formatValue(d.values[k] ?? 0)}`).join(', ')}`,
            )
            .join('; ')}
          tabIndex={0}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                textAnchor='end'
                dominantBaseline='middle'
                className='fill-tertiary text-[11px]'
              >
                {formatTick(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => (
            <g key={d.tooltipTitle}>
              {active === i && (
                <rect
                  x={PAD.left + i * slot}
                  y={PAD.top}
                  width={slot}
                  height={innerH}
                  fill={BAND}
                />
              )}
              {series.map((s, k) => {
                const v = d.values[k] ?? 0;
                const h = y(0) - y(v);
                return h > 0 ? (
                  <path
                    key={s.name}
                    d={columnPath(groupX(i) + k * (bar + GAP), y(v), bar, h)}
                    fill={s.color}
                  />
                ) : null;
              })}
              {i % labelEvery === (data.length - 1) % labelEvery && (
                <text
                  x={PAD.left + i * slot + slot / 2}
                  y={height - 6}
                  textAnchor='middle'
                  className='fill-tertiary text-[11px]'
                >
                  {d.label}
                </text>
              )}
              {/* Hit area: the whole band, much bigger than the columns. */}
              <rect
                x={PAD.left + i * slot}
                y={0}
                width={slot}
                height={height}
                fill='transparent'
                onPointerEnter={() => setActive(i)}
              />
            </g>
          ))}
        </svg>
      )}

      {group && (
        <div
          className='pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-line'
          style={{ left: tooltipLeft }}
        >
          <div className='mb-1 text-secondary'>{group.tooltipTitle}</div>
          {series.map((s, k) => (
            <div
              key={s.name}
              className='flex items-center justify-between gap-4 text-default'
            >
              <span className='flex items-center gap-1.5'>
                <span
                  className='inline-block h-2 w-2 rounded-sm'
                  style={{ background: s.color }}
                />
                {s.name}
              </span>
              <span className='font-semibold'>
                {formatValue(group.values[k] ?? 0)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ColumnChart;
