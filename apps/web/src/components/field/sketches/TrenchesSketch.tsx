import { Label, SK, VArrow, type SketchProps } from './palette';

/** Faza 5 — kanalet: trench cross-section, cables in sand, warning tape. */
const TrenchesSketch = ({ detail }: SketchProps) => (
  <g>
    {/* Ground around the trench */}
    <rect x={0} y={34} width={160} height={86} fill={SK.ground} />
    <rect x={0} y={34} width={160} height={3} fill={SK.grass} />
    {/* Spoil heap on the left */}
    <path d='M0,34 Q14,18 30,34 Z' fill={SK.soil} />
    {/* Trench: compacted soil, tape, sand bed with cables */}
    <rect x={36} y={34} width={64} height={78} fill={SK.soil} />
    {detail &&
      [
        [44, 44],
        [58, 52],
        [74, 42],
        [88, 54],
        [50, 62],
        [82, 64],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill={SK.ground} />
      ))}
    <rect x={36} y={72} width={64} height={5} fill={SK.sun} />
    <g fill={SK.danger}>
      {[40, 52, 64, 76, 88].map((x) => (
        <rect key={x} x={x} y={72} width={6} height={5} />
      ))}
    </g>
    <rect x={36} y={80} width={64} height={32} fill={SK.sand} />
    <circle cx={50} cy={98} r={5} fill={SK.ink} />
    <circle cx={64} cy={98} r={5} fill={SK.danger} />
    <circle cx={78} cy={98} r={4} fill={SK.teal} />
    <circle cx={90} cy={99} r={3} fill={SK.success} />
    <VArrow x={110} y1={36} y2={112} />
    {detail && (
      <Label x={115} y={78} anchor='start' size={8.5}>
        0.6–0.9 m
      </Label>
    )}
  </g>
);

export default TrenchesSketch;
