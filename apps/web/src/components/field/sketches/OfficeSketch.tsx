import { Label, SK, Sun, type SketchProps } from './palette';

/** Faza 0 — puna në zyrë: laptop with the layout plan + the ERO stamp. */
const OfficeSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun x={22} y={22} r={8} />
    {/* Desk */}
    <rect x={8} y={90} width={144} height={6} rx={2} fill={SK.steel} />
    <rect x={18} y={96} width={5} height={20} fill={SK.steel} />
    <rect x={137} y={96} width={5} height={20} fill={SK.steel} />
    {/* Laptop: the plan of panel rows on screen */}
    <rect x={30} y={40} width={66} height={44} rx={4} fill={SK.ink} />
    <rect x={34} y={44} width={58} height={36} rx={2} fill={SK.sky} />
    {[0, 1, 2, 3].map((row) => (
      <rect
        key={row}
        x={40}
        y={50 + row * 7.5}
        width={46}
        height={4.5}
        rx={1}
        fill={SK.panel}
      />
    ))}
    <polygon points='24,84 102,84 110,90 16,90' fill={SK.steel} />
    {/* Permit with the ERO stamp */}
    <rect x={108} y={44} width={34} height={44} rx={3} fill={SK.paper} />
    <rect
      x={108}
      y={44}
      width={34}
      height={44}
      rx={3}
      fill='none'
      stroke={SK.steel}
      strokeWidth={1.5}
    />
    {[52, 58, 64].map((y) => (
      <line
        key={y}
        x1={113}
        y1={y}
        x2={137}
        y2={y}
        stroke={SK.steel}
        strokeWidth={2}
        strokeLinecap='round'
      />
    ))}
    <circle
      cx={128}
      cy={77}
      r={9}
      fill='none'
      stroke={SK.teal}
      strokeWidth={2}
    />
    {detail && (
      <Label x={128} y={80} size={7} fill={SK.teal}>
        ERO
      </Label>
    )}
  </g>
);

export default OfficeSketch;
