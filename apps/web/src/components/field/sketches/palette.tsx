/** A sketch colour: a design-token CSS variable, so dark mode just works. */
const sk = (name: string) => `rgb(var(--c-sk-${name}))`;
const token = (name: string) => `rgb(var(--c-${name}))`;

/**
 * The phase sketches' colours (theme.css `--c-sk-*`, light + dark) plus
 * the brand tokens they share with the UI.
 */
export const SK = {
  sky: sk('sky'),
  ground: sk('ground'),
  soil: sk('soil'),
  sand: sk('sand'),
  gravel: sk('gravel'),
  grass: sk('grass'),
  steel: sk('steel'),
  panel: sk('panel'),
  cell: sk('cell'),
  teal: sk('teal'),
  ink: sk('ink'),
  paper: sk('paper'),
  skin: sk('skin'),
  sun: token('accent'),
  primary: token('primary'),
  success: token('success-solid'),
  danger: token('danger-solid'),
} as const;

/** What every sketch gets: `detail` is false at icon size (no small labels). */
export interface SketchProps {
  detail: boolean;
}

/** The sun in the top-right corner. */
export const Sun = ({ x = 136, y = 22, r = 10 }) => (
  <circle cx={x} cy={y} r={r} fill={SK.sun} />
);

/** Flat ground from `y` to the bottom, with a grass edge. */
export const Ground = ({ y = 92 }: { y?: number }) => (
  <>
    <rect x={0} y={y} width={160} height={120 - y} fill={SK.ground} />
    <rect x={0} y={y} width={160} height={3} fill={SK.grass} />
  </>
);

/** A small bold label in the sketch's ink. */
export const Label = ({
  x,
  y,
  children,
  anchor = 'middle',
  size = 9,
  fill = SK.ink,
}: {
  x: number;
  y: number;
  children: string;
  anchor?: 'start' | 'middle' | 'end';
  size?: number;
  fill?: string;
}) => (
  <text
    x={x}
    y={y}
    textAnchor={anchor}
    fontSize={size}
    fontWeight={700}
    fill={fill}
    fontFamily='inherit'
  >
    {children}
  </text>
);

/** A vertical dimension arrow from y1 to y2 at x. */
export const VArrow = ({
  x,
  y1,
  y2,
}: {
  x: number;
  y1: number;
  y2: number;
}) => (
  <g stroke={SK.ink} strokeWidth={1.5} strokeLinecap='round' fill='none'>
    <line x1={x} y1={y1} x2={x} y2={y2} />
    <polyline points={`${x - 3},${y1 + 4} ${x},${y1} ${x + 3},${y1 + 4}`} />
    <polyline points={`${x - 3},${y2 - 4} ${x},${y2} ${x + 3},${y2 - 4}`} />
  </g>
);

/** A tilted PV table: a panel slab at the given origin, β ≈ 25°. */
export const Table = ({
  x,
  y,
  w = 44,
}: {
  x: number;
  y: number;
  w?: number;
}) => {
  // Low front edge at (x, y), high back edge up and to the right.
  const dx = w * 0.9;
  const dy = w * 0.42;
  return (
    <g>
      <line
        x1={x + 6}
        y1={y - 2}
        x2={x + 6}
        y2={y + 16}
        stroke={SK.steel}
        strokeWidth={3}
      />
      <line
        x1={x + dx - 6}
        y1={y - dy + 2}
        x2={x + dx - 6}
        y2={y + 16}
        stroke={SK.steel}
        strokeWidth={3}
      />
      <polygon
        points={`${x},${y} ${x + dx},${y - dy} ${x + dx + 4},${y - dy + 4} ${x + 4},${y + 4}`}
        fill={SK.panel}
      />
      <line
        x1={x + dx / 2}
        y1={y - dy / 2}
        x2={x + dx / 2 + 4}
        y2={y - dy / 2 + 4}
        stroke={SK.cell}
        strokeWidth={1}
      />
      <line
        x1={x}
        y1={y}
        x2={x + dx}
        y2={y - dy}
        stroke={SK.cell}
        strokeWidth={1}
      />
    </g>
  );
};

/** A simple worker with a hard hat, standing with feet at (x, y). */
export const Worker = ({ x, y }: { x: number; y: number }) => (
  <g>
    <rect x={x - 4} y={y - 14} width={3} height={14} rx={1} fill={SK.ink} />
    <rect x={x + 1} y={y - 14} width={3} height={14} rx={1} fill={SK.ink} />
    <rect x={x - 6} y={y - 30} width={12} height={18} rx={3} fill={SK.teal} />
    <circle cx={x} cy={y - 35} r={5} fill={SK.skin} />
    <path d={`M${x - 6},${y - 36} a6,6 0 0 1 12,0 z`} fill={SK.sun} />
  </g>
);
