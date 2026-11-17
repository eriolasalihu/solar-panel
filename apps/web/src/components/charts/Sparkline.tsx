import { useId } from 'react';
import { cx } from '@/components/common';
import { smoothPath } from '@/components/charts';

type SparklineProps = {
  values: number[];
  /** What the line shows, for screen readers ("Projekte të reja, 12 muaj"). */
  label: string;
  /** Sets the colour through `currentColor`, e.g. 'text-primary'. */
  className?: string;
  /** The end dot's ring: the colour of the surface under the line. */
  ringColor?: string;
  height?: number;
  /**
   * Fill the box's whole width (a card's bottom edge): the line stretches,
   * so there is no end dot (it would turn oval).
   */
  stretch?: boolean;
};

const WIDTH = 120;
const PAD = 5;

/**
 * A glance at a trend: a smooth 2px line over a soft gradient, ending in a
 * dot ringed in the surface colour (or edge to edge with `stretch`). No
 * axes; the number beside it says the value.
 */
const Sparkline = ({
  values,
  label,
  className,
  ringColor = 'rgb(var(--c-surface))',
  height = 40,
  stretch = false,
}: SparklineProps) => {
  const gradient = useId();
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const padX = stretch ? 0 : PAD;
  const step = (WIDTH - padX * 2) / (values.length - 1);
  const points = values.map((v, i) => ({
    x: padX + i * step,
    y: PAD + (height - PAD * 2) * (1 - v / max),
  }));
  const line = smoothPath(points);
  const last = points[points.length - 1]!;
  const area = `${line} L${last.x},${height} L${padX},${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      preserveAspectRatio={stretch ? 'none' : undefined}
      className={cx('reveal-x', className)}
      role='img'
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradient} x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0%' stopColor='currentColor' stopOpacity={0.22} />
          <stop offset='100%' stopColor='currentColor' stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradient})`} />
      <path
        d={line}
        fill='none'
        stroke='currentColor'
        strokeWidth={2}
        strokeLinejoin='round'
        strokeLinecap='round'
        vectorEffect='non-scaling-stroke'
      />
      {!stretch && (
        <circle
          cx={last.x}
          cy={last.y}
          r={4}
          fill='currentColor'
          stroke={ringColor}
          strokeWidth={2}
          vectorEffect='non-scaling-stroke'
        />
      )}
    </svg>
  );
};

export default Sparkline;
