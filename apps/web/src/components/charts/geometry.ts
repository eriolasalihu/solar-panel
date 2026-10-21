/**
 * A smooth line through the points that never overshoots them (monotone
 * cubic, Fritsch–Carlson): a month with 0 stays on the floor instead of
 * dipping below it, and a peak is never drawn higher than it was.
 */
export const smoothPath = (pts: { x: number; y: number }[]) => {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M${pts[0]!.x},${pts[0]!.y}`;
  const dx = pts.slice(1).map((p, i) => p.x - pts[i]!.x);
  const slope = pts.slice(1).map((p, i) => (p.y - pts[i]!.y) / dx[i]!);
  const t: number[] = [slope[0]!];
  for (let i = 1; i < n - 1; i++) {
    const a = slope[i - 1]!;
    const b = slope[i]!;
    t.push(
      a * b <= 0
        ? 0
        : (3 * (dx[i - 1]! + dx[i]!)) /
            ((2 * dx[i]! + dx[i - 1]!) / a + (dx[i]! + 2 * dx[i - 1]!) / b),
    );
  }
  t.push(slope[n - 2]!);
  let d = `M${pts[0]!.x},${pts[0]!.y}`;
  for (let i = 0; i < n - 1; i++) {
    const p = pts[i]!;
    const q = pts[i + 1]!;
    const h = dx[i]! / 3;
    d += ` C${p.x + h},${p.y + h * t[i]!} ${q.x - h},${q.y - h * t[i + 1]!} ${q.x},${q.y}`;
  }
  return d;
};

/**
 * A y-axis that reads well: 0 up to a round top in 3–5 even steps of
 * 1, 2 or 5 × 10ⁿ ("0, 2, 4, 6"), never "1,5". With `integer` (counts) the
 * step is at least 1.
 */
export const niceScale = (max: number, integer = false) => {
  const top = Math.max(max, integer ? 1 : 0) || 1;
  const raw = top / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 5, 10].map((s) => s * magnitude).find((s) => s >= raw)!;
  if (integer) step = Math.max(1, Math.round(step));
  const yMax = Math.ceil(top / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= yMax + step / 2; v += step) ticks.push(v);
  return { yMax, ticks };
};
