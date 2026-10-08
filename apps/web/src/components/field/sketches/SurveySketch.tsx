import { Ground, SK, Sun, type SketchProps } from './palette';

/** Faza 1 — matja e tokës: the surveyor's tripod and the stakes. */
const SurveySketch = ({ detail }: SketchProps) => (
  <g>
    <Sun />
    <Ground />
    {/* Tripod with the total station */}
    <g stroke={SK.ink} strokeWidth={2.5} strokeLinecap='round'>
      <line x1={50} y1={54} x2={34} y2={94} />
      <line x1={50} y1={54} x2={50} y2={96} />
      <line x1={50} y1={54} x2={66} y2={94} />
    </g>
    <rect x={40} y={38} width={20} height={16} rx={3} fill={SK.sun} />
    <rect x={43} y={42} width={8} height={6} rx={1} fill={SK.panel} />
    <rect x={58} y={43} width={12} height={5} rx={2} fill={SK.ink} />
    {/* Line of sight to the stakes */}
    {detail && (
      <line
        x1={70}
        y1={45}
        x2={140}
        y2={74}
        stroke={SK.danger}
        strokeWidth={1.5}
        strokeDasharray='4 3'
      />
    )}
    {/* Stakes with flags */}
    {[96, 118, 140].map((x, i) => (
      <g key={x}>
        <rect
          x={x - 1.5}
          y={74 + i * 2}
          width={3}
          height={22 - i * 2}
          fill={SK.soil}
        />
        <polygon
          points={`${x + 1.5},${74 + i * 2} ${x + 11},${78 + i * 2} ${x + 1.5},${82 + i * 2}`}
          fill={SK.danger}
        />
      </g>
    ))}
  </g>
);

export default SurveySketch;
