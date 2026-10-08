import { Label, SK, type SketchProps } from './palette';

/** Faza 8 — testimi: multimeter reading 712 V and the I-V curve. */
const TestingSketch = ({ detail }: SketchProps) => (
  <g>
    {/* Multimeter */}
    <rect x={12} y={18} width={54} height={86} rx={8} fill={SK.sun} />
    <rect x={18} y={26} width={42} height={24} rx={3} fill={SK.paper} />
    {detail ? (
      <Label x={39} y={43} size={12}>
        712 V
      </Label>
    ) : (
      <rect x={24} y={34} width={30} height={8} rx={1} fill={SK.ink} />
    )}
    <circle cx={39} cy={72} r={11} fill={SK.ink} />
    <line
      x1={39}
      y1={72}
      x2={45}
      y2={64}
      stroke={SK.sun}
      strokeWidth={2.5}
      strokeLinecap='round'
    />
    <circle cx={28} cy={94} r={3} fill={SK.danger} />
    <circle cx={50} cy={94} r={3} fill={SK.ink} />
    {/* I-V curve */}
    <g stroke={SK.ink} strokeWidth={2} strokeLinecap='round' fill='none'>
      <polyline points='82,22 82,98 152,98' />
    </g>
    <path
      d='M82,36 L124,38 Q136,40 140,60 L146,98'
      fill='none'
      stroke={SK.primary}
      strokeWidth={3}
      strokeLinecap='round'
    />
    <circle cx={131} cy={42} r={3.5} fill={SK.danger} />
    {detail && (
      <>
        <Label x={76} y={30} size={8}>
          I
        </Label>
        <Label x={152} y={110} size={8}>
          V
        </Label>
      </>
    )}
  </g>
);

export default TestingSketch;
