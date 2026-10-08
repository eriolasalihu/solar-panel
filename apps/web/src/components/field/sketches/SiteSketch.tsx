import { Ground, SK, Sun, type SketchProps } from './palette';

/** Faza 2 — organizimi i terrenit: excavator, gravel road and the fence. */
const SiteSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun x={26} y={22} />
    <Ground y={88} />
    {/* Gravel road */}
    <polygon points='54,120 84,88 104,88 102,120' fill={SK.gravel} />
    {detail &&
      [
        [74, 100],
        [88, 95],
        [92, 108],
        [80, 114],
        [96, 116],
        [86, 104],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} fill={SK.steel} />
      ))}
    {/* Excavator */}
    <rect x={10} y={82} width={44} height={10} rx={5} fill={SK.ink} />
    <rect x={14} y={62} width={34} height={20} rx={3} fill={SK.sun} />
    <rect x={32} y={50} width={16} height={14} rx={2} fill={SK.sun} />
    <rect x={35} y={53} width={10} height={8} rx={1} fill={SK.sky} />
    <g stroke={SK.ink} strokeWidth={4} strokeLinecap='round' fill='none'>
      <polyline points='48,66 66,44 76,66' />
    </g>
    <polygon points='70,64 84,64 80,74 72,74' fill={SK.ink} />
    {/* Fence */}
    {[116, 128, 140, 152].map((x) => (
      <rect key={x} x={x - 1.5} y={62} width={3} height={28} fill={SK.steel} />
    ))}
    <line
      x1={112}
      y1={68}
      x2={156}
      y2={68}
      stroke={SK.steel}
      strokeWidth={1.5}
    />
    <line
      x1={112}
      y1={80}
      x2={156}
      y2={80}
      stroke={SK.steel}
      strokeWidth={1.5}
    />
  </g>
);

export default SiteSketch;
