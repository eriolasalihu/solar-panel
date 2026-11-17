import { useElementSize } from '@mantine/hooks';
import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { niceScale, smoothPath } from '@/components/charts';

export interface AreaPoint {
  label: string;
  tooltipTitle: string;
  value: number;
}

type AreaChartProps = {
  data: AreaPoint[];
  /** What the line is, in the tooltip: "Projekte të reja". */
  name: string;
  /** The line's colour (validated against both surfaces). */
  color: string;
  /** Full value in the tooltip, e.g. "3 projekte". */
  formatValue: (v: number) => string;
  /** Short value on the y-axis, e.g. "15 mijë". */
  formatTick: (v: number) => string;
  /** Counts: whole-number steps on the axis. */
  integer?: boolean;
  height?: number;
};

const PAD = { top: 16, right: 14, bottom: 28, left: 44 };
const GRID = 'rgb(var(--c-line))';
const AXIS_TEXT = 'fill-tertiary text-[11px]';

/**
 * One measure over time as a smooth line on a soft gradient (as in a
 * modern cash-flow card): dashed hairline grid, the scale on the left,
 * the months under it. Hover or arrow keys show a crosshair, a dot on the
 * line and a tooltip with the month and its value.
 */
const AreaChart = ({
  data,
  name,
  color,
  formatValue,
  formatTick,
  integer = false,
  height = 240,
}: AreaChartProps) => {
  const { ref, width } = useElementSize();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();

  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const { yMax, ticks } = niceScale(
    Math.max(0, ...data.map((d) => d.value)),
    integer,
  );
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const x = (i: number) => PAD.left + i * step;

  const pts = data.map((d, i) => ({ x: x(i), y: y(d.value) }));
  const line = smoothPath(pts);
  const area =
    pts.length > 1
      ? `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`
      : '';
  const labelEvery = step < 40 ? 2 : 1;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const left = e.currentTarget.getBoundingClientRect().left;
    const i = Math.round((e.clientX - left - PAD.left) / (step || 1));
    setActive(Math.min(Math.max(i, 0), data.length - 1));
  };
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

  const point = active === null ? null : data[active];
  const tipLeft =
    active === null ? 0 : Math.min(Math.max(x(active), 80), width - 80);

  return (
    <div ref={ref} className='relative w-full' style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className='reveal-x block touch-pan-y outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary'
          role='img'
          aria-label={`${name}: ${data.map((d) => `${d.tooltipTitle} ${formatValue(d.value)}`).join(', ')}`}
          tabIndex={0}
          onKeyDown={onKey}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0%' stopColor={color} stopOpacity={0.24} />
              <stop offset='100%' stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeWidth={1}
                strokeDasharray={t === 0 ? undefined : '3 5'}
              />
              <text
                x={PAD.left - 10}
                y={y(t)}
                textAnchor='end'
                dominantBaseline='middle'
                className={AXIS_TEXT}
              >
                {formatTick(t)}
              </text>
            </g>
          ))}

          {area && <path d={area} fill={`url(#${gradientId})`} />}
          <path
            d={line}
            fill='none'
            stroke={color}
            strokeWidth={2.5}
            strokeLinecap='round'
            strokeLinejoin='round'
          />

          {data.map(
            (d, i) =>
              i % labelEvery === (data.length - 1) % labelEvery && (
                <text
                  key={d.tooltipTitle}
                  x={x(i)}
                  y={height - 6}
                  textAnchor='middle'
                  className={AXIS_TEXT}
                >
                  {d.label}
                </text>
              ),
          )}

          {active !== null && point && (
            <g pointerEvents='none'>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={y(0)}
                stroke='rgb(var(--c-line-strong))'
                strokeWidth={1}
              />
              <circle
                cx={x(active)}
                cy={y(point.value)}
                r={5.5}
                fill='rgb(var(--c-surface))'
                stroke={color}
                strokeWidth={2.5}
              />
            </g>
          )}
        </svg>
      )}

      {point && (
        <div
          className='pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-xl bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-line'
          style={{ left: tipLeft }}
        >
          <div className='mb-1 font-semibold text-default'>
            {point.tooltipTitle}
          </div>
          <div className='flex items-center justify-between gap-4 text-secondary'>
            <span className='flex items-center gap-1.5'>
              <span
                className='inline-block h-2 w-2 rounded-full'
                style={{ background: color }}
              />
              {name}
            </span>
            <span className='font-semibold text-default'>
              {formatValue(point.value)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AreaChart;
