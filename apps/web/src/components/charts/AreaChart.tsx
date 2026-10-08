import { useElementSize } from '@mantine/hooks';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';

interface AreaPoint {
  label: string;
  tooltipTitle: string;
  value: number;
}

type AreaChartProps = {
  data: AreaPoint[];
  color: string;
  /** Singular and plural noun for the tooltip, e.g. ['partner', 'partnerë']. */
  unit: [string, string];
  height?: number;
};

const PAD = { top: 16, right: 12, bottom: 26, left: 32 };
// Recessive chart chrome: hairline grid, crosshair, ring around the dot.
// Theme variables, so the chart chrome follows light/dark mode.
const GRID = 'rgb(var(--c-line))';
const CROSSHAIR = 'rgb(var(--c-line-strong))';
const SURFACE = 'rgb(var(--c-surface))';

/** Round up to a tidy axis maximum with whole-number ticks. */
const niceMax = (max: number) => {
  if (max <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => max <= s * magnitude * 4)!;
  return Math.ceil(max / (step * magnitude)) * step * magnitude;
};

// Single-series area chart: 2px line, 10% wash, hairline grid, and a
// crosshair + tooltip on hover (arrow keys move it when focused).
const AreaChart = ({ data, color, unit, height = 220 }: AreaChartProps) => {
  const { ref, width } = useElementSize();
  const [active, setActive] = useState<number | null>(null);

  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const yMax = niceMax(Math.max(...data.map((d) => d.value), 0));
  const ticks = [0, yMax / 4, yMax / 2, (yMax * 3) / 4, yMax];
  const x = (i: number) =>
    PAD.left +
    (data.length > 1 ? (i * innerW) / (data.length - 1) : innerW / 2);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;

  const line = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
  const area = `${x(0)},${y(0)} ${line} ${x(data.length - 1)},${y(0)}`;
  // Thin out month labels when the chart is narrow so they never collide.
  const labelEvery = innerW / data.length < 34 ? 2 : 1;

  const nearest = (clientX: number, rect: DOMRect) => {
    const px = clientX - rect.left - PAD.left;
    const i = Math.round((px / innerW) * (data.length - 1));
    return Math.min(Math.max(i, 0), data.length - 1);
  };

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const svg = e.currentTarget.ownerSVGElement;
    if (svg) setActive(nearest(e.clientX, svg.getBoundingClientRect()));
  };

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const last = data.length - 1;
    setActive((i) => {
      const from = i ?? last;
      return Math.min(
        Math.max(from + (e.key === 'ArrowRight' ? 1 : -1), 0),
        last,
      );
    });
  };

  const point = active === null ? null : data[active];
  const tooltipLeft =
    active === null ? 0 : Math.min(Math.max(x(active), 70), width - 70);

  return (
    <div ref={ref} className='relative w-full' style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className='block outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-primary'
          role='img'
          aria-label={`${unit[1]} në muaj: ${data.map((d) => `${d.tooltipTitle} ${d.value}`).join(', ')}`}
          tabIndex={0}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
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
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            i % labelEvery === (data.length - 1) % labelEvery ? (
              <text
                key={d.tooltipTitle}
                x={x(i)}
                y={height - 6}
                textAnchor='middle'
                className='fill-tertiary text-[11px]'
              >
                {d.label}
              </text>
            ) : null,
          )}

          <polygon points={area} fill={color} fillOpacity={0.1} />
          <polyline
            points={line}
            fill='none'
            stroke={color}
            strokeWidth={2}
            strokeLinejoin='round'
            strokeLinecap='round'
          />

          {point && active !== null && (
            <g pointerEvents='none'>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={y(0)}
                stroke={CROSSHAIR}
                strokeWidth={1}
              />
              <circle
                cx={x(active)}
                cy={y(point.value)}
                r={5}
                fill={color}
                stroke={SURFACE}
                strokeWidth={2}
              />
            </g>
          )}

          {/* Hit area bigger than the line itself. */}
          <rect
            x={PAD.left}
            y={0}
            width={innerW}
            height={height}
            fill='transparent'
            onPointerMove={onMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}

      {point && active !== null && (
        <div
          className='pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-line'
          style={{ left: tooltipLeft, top: Math.max(y(point.value) - 64, 0) }}
        >
          <div className='text-secondary'>{point.tooltipTitle}</div>
          <div className='flex items-center gap-1.5 font-semibold text-default'>
            <span
              className='inline-block h-2 w-2 rounded-full'
              style={{ background: color }}
            />
            {point.value} {point.value === 1 ? unit[0] : unit[1]}
          </div>
        </div>
      )}
    </div>
  );
};

export default AreaChart;
