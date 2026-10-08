import { Ground, Label, SK, Sun, Table, type SketchProps } from './palette';

/** Faza 4 — konstruksioni: tilted tables and the row pitch between them. */
const StructureSketch = ({ detail }: SketchProps) => (
  <g>
    <Sun />
    <Ground y={92} />
    <Table x={14} y={76} w={50} />
    <Table x={86} y={76} w={50} />
    {/* Pitch: front edge to front edge */}
    <g stroke={SK.danger} strokeWidth={1.5} strokeLinecap='round' fill='none'>
      <line x1={14} y1={104} x2={86} y2={104} />
      <polyline points='18,101 14,104 18,107' />
      <polyline points='82,101 86,104 82,107' />
      <line x1={14} y1={98} x2={14} y2={110} strokeDasharray='2 2' />
      <line x1={86} y1={98} x2={86} y2={110} strokeDasharray='2 2' />
    </g>
    {detail && (
      <Label x={50} y={117} size={8}>
        pitch
      </Label>
    )}
  </g>
);

export default StructureSketch;
