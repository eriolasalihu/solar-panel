import { Ground, Label, SK, Sun, type SketchProps } from './palette';

/** Faza 7 — inverterët: the inverter station and the warning sign. */
const InvertersSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun x={24} y={22} r={8} />
    <Ground y={96} />
    {/* Station frame with three inverters */}
    <rect x={20} y={38} width={92} height={58} rx={3} fill={SK.steel} />
    <rect x={16} y={34} width={100} height={6} rx={2} fill={SK.ink} />
    {[28, 56, 84].map((x) => (
      <g key={x}>
        <rect x={x} y={48} width={20} height={30} rx={3} fill={SK.paper} />
        <rect x={x + 4} y={53} width={12} height={7} rx={1} fill={SK.primary} />
        <circle cx={x + 10} cy={70} r={2} fill={SK.success} />
        <line
          x1={x + 10}
          y1={78}
          x2={x + 10}
          y2={96}
          stroke={SK.ink}
          strokeWidth={2.5}
        />
      </g>
    ))}
    {/* Warning sign on a post */}
    <rect x={136} y={70} width={3} height={28} fill={SK.steel} />
    <polygon
      points='137.5,44 154,72 121,72'
      fill={SK.sun}
      stroke={SK.ink}
      strokeWidth={2}
      strokeLinejoin='round'
    />
    {detail ? (
      <Label x={137.5} y={68} size={14}>
        !
      </Label>
    ) : (
      <rect x={136} y={56} width={3} height={10} fill={SK.ink} />
    )}
  </g>
);

export default InvertersSketch;
