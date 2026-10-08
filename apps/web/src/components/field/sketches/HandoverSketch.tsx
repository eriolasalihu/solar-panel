import { SK, Sun, type SketchProps } from './palette';

/** Faza 9 — dorëzimi: the handshake and the signed handover document. */
const HandoverSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun x={24} y={22} r={8} />
    {/* Signed document with a check */}
    <rect x={100} y={18} width={44} height={56} rx={3} fill={SK.paper} />
    <rect
      x={100}
      y={18}
      width={44}
      height={56}
      rx={3}
      fill='none'
      stroke={SK.steel}
      strokeWidth={1.5}
    />
    {[28, 35, 42].map((y) => (
      <line
        key={y}
        x1={106}
        y1={y}
        x2={138}
        y2={y}
        stroke={SK.steel}
        strokeWidth={2}
        strokeLinecap='round'
      />
    ))}
    {detail && (
      <path
        d='M106,62 q6,-8 10,0 t10,-2'
        fill='none'
        stroke={SK.primary}
        strokeWidth={1.5}
      />
    )}
    <circle cx={132} cy={60} r={7} fill={SK.success} />
    <polyline
      points='128.5,60 131,63 136,57'
      fill='none'
      stroke={SK.paper}
      strokeWidth={2}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    {/* Handshake: two sleeves meeting in clasped hands */}
    <polygon points='4,112 20,112 52,84 40,74' fill={SK.teal} />
    <polygon points='156,112 140,112 102,84 112,74' fill={SK.panel} />
    <rect
      x={38}
      y={76}
      width={8}
      height={12}
      rx={2}
      fill={SK.paper}
      transform='rotate(-40 42 82)'
    />
    <rect
      x={104}
      y={76}
      width={8}
      height={12}
      rx={2}
      fill={SK.paper}
      transform='rotate(40 108 82)'
    />
    <ellipse cx={76} cy={81} rx={24} ry={11} fill={SK.skin} />
    <ellipse
      cx={70}
      cy={70}
      rx={9}
      ry={4}
      fill={SK.skin}
      transform='rotate(-15 70 70)'
    />
    <g stroke={SK.soil} strokeWidth={1.5} strokeLinecap='round'>
      <line x1={66} y1={74} x2={66} y2={86} />
      <line x1={74} y1={72} x2={74} y2={88} />
      <line x1={82} y1={72} x2={82} y2={88} />
    </g>
  </g>
);

export default HandoverSketch;
