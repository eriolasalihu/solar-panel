import { Ground, SK, Sun, Table, Worker, type SketchProps } from './palette';

/** Faza 6 — montimi i paneleve: rows of panels and a worker. */
const PanelsSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun x={24} y={22} />
    <Ground y={94} />
    <Table x={54} y={60} w={40} />
    <Table x={100} y={60} w={40} />
    <Table x={40} y={82} w={46} />
    <Table x={92} y={82} w={46} />
    <Worker x={20} y={108} />
    {/* The panel the worker carries */}
    {detail && (
      <rect
        x={26}
        y={72}
        width={8}
        height={24}
        rx={1}
        fill={SK.panel}
        stroke={SK.cell}
        strokeWidth={1}
      />
    )}
  </g>
);

export default PanelsSketch;
