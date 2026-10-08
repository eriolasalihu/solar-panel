import { Label, SK, Sun, VArrow, type SketchProps } from './palette';

/** Faza 3 — vendosja e shtyllave: piles driven 1.5–2 m into the ground. */
const PilesSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun x={24} y={22} r={8} />
    {/* Ground in cross-section */}
    <rect x={0} y={62} width={160} height={58} fill={SK.ground} />
    <rect x={0} y={62} width={160} height={3} fill={SK.grass} />
    {detail &&
      [
        [16, 84],
        [30, 102],
        [58, 92],
        [88, 108],
        [104, 80],
        [20, 112],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2} fill={SK.soil} />
      ))}
    {/* Piles: part above, most of it in the ground */}
    {[38, 70, 102].map((x) => (
      <g key={x}>
        <rect x={x - 3} y={40} width={6} height={68} fill={SK.steel} />
        <polygon
          points={`${x - 3},108 ${x + 3},108 ${x},114`}
          fill={SK.steel}
        />
      </g>
    ))}
    {/* Rammer head on the middle pile */}
    <rect x={62} y={24} width={16} height={14} rx={2} fill={SK.sun} />
    <rect x={66} y={18} width={8} height={6} fill={SK.ink} />
    <VArrow x={120} y1={64} y2={112} />
    {detail && (
      <Label x={125} y={92} anchor='start' size={8.5}>
        1.5–2 m
      </Label>
    )}
  </g>
);

export default PilesSketch;
