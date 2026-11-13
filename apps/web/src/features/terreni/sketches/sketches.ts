/* =====================================================================
   SKICAT — ilustrime të sheshta (flat) në paletën e ACE Solar.
   Çdo skicë ndërtohet nga primitiva të përbashkëta, që të duken si një
   familje: e njëjta tokë, i njëjti diell, i njëjti stil konstruksioni.
   Pjesa që montohet NË KËTË HAP është gjithmonë me blu ACE; pjesët e
   montuara më parë janë gri çeliku; pjesët që vijnë më vonë — vijë e ndërprerë.

   Port of docs/terreni-toke/sketches.js as an ES module: the drawings are
   the engineer's and are unchanged; only type annotations and the exports
   were added. sketch(id) returns an SVG string (viewBox 0 0 160 120).
   ===================================================================== */

export const SK = {
  sky: '#E8F0FA',
  skyDk: '#D9E6F6',
  ground: '#DCC9A4',
  groundDk: '#C8B289',
  grass: '#A4CC86',
  soil: '#B48E5E',
  soilDk: '#8F6E47',
  cut: '#CDB38C',
  navy: '#12143A',
  blue: '#2558F7',
  blueLt: '#C9D7FD',
  blueMd: '#7D9BFA',
  blueXl: '#E6EDFF',
  steel: '#AEB7C9',
  steelDk: '#7C879C',
  steelLt: '#DADFE9',
  panel: '#1E3F96',
  panelLn: '#4A6FD6',
  frame: '#DEE4F0',
  sun: '#F6B73C',
  machine: '#F5B83D',
  machineDk: '#D4961A',
  red: '#E25A4A',
  green: '#2E9E5B',
  sand: '#EEDFAE',
  tape: '#F2C522',
  cable: '#2B2F45',
  cableDC: '#D7483B',
  white: '#FFFFFF',
  paper: '#FFFFFF',
  ink: '#5B6478',
  dim: '#A6AEBF',
} as const;

/** 'done' (grey steel), 'hl' (ACE blue: this step), 'ghost' (dashed: later), 'red'. */
type State = string;

let _skId = 0;
const _u = () => 'sk' + ++_skId;

/* ----- primitiva bazë ----- */
const R = (
  x: number,
  y: number,
  w: number,
  h: number,
  f: string,
  rx = 0,
  extra = '',
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${extra}/>`;
const C = (cx: number, cy: number, r: number, f: string, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${extra}/>`;
const L = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  s: string,
  w = 2,
  extra = '',
) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const P = (d: string, f = 'none', s = 'none', w = 2, extra = '') =>
  `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const T = (
  x: number,
  y: number,
  t: string | number,
  size = 8,
  f: string = SK.navy,
  anchor = 'middle',
  weight = 700,
  extra = '',
) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${f}" text-anchor="${anchor}" font-weight="${weight}" font-family="Inter, system-ui, sans-serif" ${extra}>${t}</text>`;
const G = (inner: string, extra = '') => `<g ${extra}>${inner}</g>`;

const col = (state?: State) =>
  state === 'hl' ? SK.blue : state === 'ghost' ? 'none' : SK.steel;
const strokeOf = (state?: State) =>
  state === 'hl' ? SK.blue : state === 'ghost' ? SK.steelDk : SK.steelDk;
const ghostAttr = (state?: State) =>
  state === 'ghost' ? 'stroke-dasharray="3 2.5" opacity="0.75"' : '';

/* ----- skena ----- */
interface SceneOpts {
  hz?: number;
  ground?: boolean;
  sun?: boolean;
  paper?: boolean;
  label?: string;
}
function scene(inner: string, o: SceneOpts = {}) {
  const hz = o.hz ?? 86;
  const id = _u();
  const ground = o.ground !== false;
  return `<svg viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${o.label || ''}">
<defs><clipPath id="${id}"><rect width="160" height="120" rx="14"/></clipPath></defs>
<g clip-path="url(#${id})">
<rect width="160" height="120" fill="${o.paper ? SK.blueXl : SK.sky}"/>
${ground ? R(0, hz, 160, 120 - hz, SK.ground) + R(0, hz, 160, 3, SK.grass) : ''}
${o.sun !== false && !o.paper ? C(134, 22, 9, SK.sun) : ''}
${inner}
</g></svg>`;
}

/* ----- objekte ----- */
function pile(
  x: number,
  top: number,
  hz: number,
  state: State = 'done',
  w = 4.5,
  depth = 18,
) {
  const f = col(state),
    s = strokeOf(state);
  const above = `<rect x="${x - w / 2}" y="${top}" width="${w}" height="${hz - top}" fill="${f}" stroke="${s}" stroke-width="1.2" ${ghostAttr(state)}/>`;
  const below =
    state === 'ghost'
      ? ''
      : `<rect x="${x - w / 2}" y="${hz}" width="${w}" height="${depth}" fill="${f}" stroke="${s}" stroke-width="1.2" stroke-dasharray="2 2" opacity="0.55"/>`;
  return above + below;
}

interface TableSideOpts {
  xShort?: State;
  piles?: State;
  beam?: State;
  purlins?: State;
  panels?: State;
  profiles?: State;
  inverter?: State;
  tray?: State;
}
/* tabela në pamje anësore: fronti majtas (i ulët), shpina djathtas (e lartë) */
function tableSide(x0: number, hz: number, o: TableSideOpts = {}) {
  const fx = x0 + 12,
    bx = x0 + 54,
    fT = hz - 22,
    bT = hz - 43;
  const dx = fx - bx,
    dy = fT - bT; // drejtimi i beam-it (nga shpina te fronti)
  const len = Math.hypot(dx, dy);
  const ux = dx / len,
    uy = dy / len; // njësi përgjatë beam-it
  const nx = uy,
    ny = -ux; // normalja lart (dx<0 → nx<0? kontroll)
  // normalja duhet të tregojë lart (y negativ)
  const NX = ny < 0 ? nx : -nx,
    NY = ny < 0 ? ny : -ny;
  const pt = (t: number, off: number): [number, number] => [
    bx + dx * t + NX * off,
    bT + dy * t + NY * off,
  ];
  let s = '';
  // X të shkurtër (pas pilave)
  if (o.xShort) {
    const st = o.xShort;
    s += L(
      fx,
      hz - 5,
      bx,
      bT + 14,
      st === 'hl' ? SK.blue : SK.steelDk,
      st === 'hl' ? 2.2 : 1.6,
      ghostAttr(st),
    );
    s += L(
      fx,
      fT + 7,
      bx,
      hz - 5,
      st === 'hl' ? SK.blue : SK.steelDk,
      st === 'hl' ? 2.2 : 1.6,
      ghostAttr(st),
    );
  }
  if (o.piles) {
    s += pile(fx, fT, hz, o.piles);
    s += pile(bx, bT, hz, o.piles);
  }
  if (o.beam) {
    const [ax, ay] = pt(-0.12, 0),
      [cx, cy] = pt(1.12, 0);
    s += L(
      ax,
      ay,
      cx,
      cy,
      o.beam === 'hl' ? SK.blue : o.beam === 'ghost' ? SK.steelDk : SK.steel,
      4,
      ghostAttr(o.beam),
    );
    if (o.beam !== 'ghost')
      s += L(ax, ay, cx, cy, strokeOf(o.beam), 4, 'fill="none" opacity="0.35"');
  }
  if (o.purlins) {
    [0.08, 0.5, 0.92].forEach((t) => {
      const [px, py] = pt(t, 4);
      s += `<rect x="${px - 2.4}" y="${py - 2.4}" width="4.8" height="4.8" rx="1" fill="${col(o.purlins)}" stroke="${strokeOf(o.purlins)}" stroke-width="1.1" ${ghostAttr(o.purlins)} transform="rotate(${(Math.atan2(dy, dx) * 180) / Math.PI} ${px} ${py})"/>`;
    });
  }
  if (o.panels) {
    const [ax, ay] = pt(-0.16, 9),
      [cx, cy] = pt(1.16, 9);
    const f =
      o.panels === 'hl' ? SK.blue : o.panels === 'ghost' ? 'none' : SK.panel;
    s += L(
      ax,
      ay,
      cx,
      cy,
      f === 'none' ? SK.steelDk : f,
      7.5,
      ghostAttr(o.panels),
    );
    if (o.panels !== 'ghost') {
      const [mx, my] = pt(0.5, 9);
      s += L(
        mx + NX * 4.2,
        my + NY * 4.2,
        mx - NX * 4.2,
        my - NY * 4.2,
        SK.frame,
        1.2,
      );
      const [tx, ty] = pt(-0.16, 12.6),
        [t2x, t2y] = pt(1.16, 12.6);
      s += L(tx, ty, t2x, t2y, SK.frame, 1);
    }
  }
  if (o.profiles) {
    const st = o.profiles;
    s += L(
      bx + 6,
      hz - 40,
      bx + 6,
      hz - 16,
      col(st) === 'none' ? SK.steelDk : col(st),
      2.4,
      ghostAttr(st),
    );
    s += L(
      bx + 16,
      hz - 40,
      bx + 16,
      hz - 16,
      col(st) === 'none' ? SK.steelDk : col(st),
      2.4,
      ghostAttr(st),
    );
    s += L(bx + 2, hz - 36, bx + 6, hz - 36, SK.steelDk, 1.6);
    s += L(bx + 2, hz - 20, bx + 6, hz - 20, SK.steelDk, 1.6);
  }
  if (o.inverter) s += inverterBox(bx + 4, hz - 38, 14, 18, o.inverter);
  if (o.tray) {
    const st = o.tray;
    s += `<rect x="${bx + 2}" y="${hz - 13}" width="34" height="5" rx="1" fill="${col(st)}" stroke="${strokeOf(st)}" stroke-width="1.1" ${ghostAttr(st)}/>`;
    for (let i = 1; i < 6; i++)
      s += L(
        bx + 2 + i * 5.6,
        hz - 13,
        bx + 2 + i * 5.6,
        hz - 8,
        SK.white,
        0.8,
        'opacity="0.7"',
      );
  }
  return { svg: s, fx, bx, fT, bT, pt };
}

interface TableFrontOpts {
  xLong?: State;
  piles?: State;
  rail?: State;
  panels?: State;
}
/* tabela në pamje ballore: 3 pila, binari sipër, X-at e gjatë mes tyre */
function tableFront(x0: number, hz: number, o: TableFrontOpts = {}) {
  const xs = [x0, x0 + 36, x0 + 72] as const,
    top = hz - 36;
  let s = '';
  if (o.xLong) {
    for (let i = 0; i < 2; i++) {
      const a = xs[i] ?? x0,
        b = xs[i + 1] ?? x0,
        st = o.xLong;
      s += L(
        a,
        hz - 6,
        b,
        top + 8,
        st === 'hl' ? SK.blue : SK.steelDk,
        st === 'hl' ? 2.4 : 1.6,
        ghostAttr(st),
      );
      s += L(
        a,
        top + 8,
        b,
        hz - 6,
        st === 'hl' ? SK.blue : SK.steelDk,
        st === 'hl' ? 2.4 : 1.6,
        ghostAttr(st),
      );
    }
  }
  xs.forEach((x) => (s += pile(x, top, hz, o.piles || 'done')));
  if (o.rail)
    s += L(
      x0 - 8,
      top,
      x0 + 80,
      top,
      col(o.rail) === 'none' ? SK.steelDk : col(o.rail),
      4,
      ghostAttr(o.rail),
    );
  if (o.panels) {
    const f = o.panels === 'hl' ? SK.blue : SK.panel;
    s += R(x0 - 10, top - 26, 92, 24, f, 2);
    for (let i = 1; i < 4; i++)
      s += L(
        x0 - 10 + i * 23,
        top - 26,
        x0 - 10 + i * 23,
        top - 2,
        SK.frame,
        1,
      );
    s += L(x0 - 10, top - 14, x0 + 82, top - 14, SK.frame, 1);
  }
  return s;
}

function inverterBox(
  x: number,
  y: number,
  w: number,
  h: number,
  state: State = 'done',
) {
  const f = state === 'hl' ? SK.blue : state === 'ghost' ? 'none' : SK.steelLt;
  const s = state === 'hl' ? SK.blue : SK.steelDk;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${f}" stroke="${s}" stroke-width="1.2" ${ghostAttr(state)}/>`;
  if (state !== 'ghost') {
    out += R(
      x + 2.5,
      y + 2.5,
      w - 5,
      3,
      state === 'hl' ? SK.white : SK.navy,
      0.6,
      'opacity="0.9"',
    );
    for (let i = 0; i < 3; i++)
      out += L(
        x + 3,
        y + h - 3 - i * 2.6,
        x + w - 3,
        y + h - 3 - i * 2.6,
        state === 'hl' ? SK.white : SK.steelDk,
        0.8,
        'opacity="0.7"',
      );
  }
  return out;
}

function pileDriver(x: number, hz: number) {
  // makina e ngulitjes: zinxhirë, trup, kullë (mast) me çekiç
  let s = '';
  s += R(x + 8, hz - 9, 40, 9, SK.navy, 4.5);
  s += R(x + 12, hz - 24, 30, 16, SK.machine, 2);
  s += R(x + 30, hz - 36, 12, 13, SK.machine, 2);
  s += R(x + 32, hz - 34, 8, 7, SK.skyDk, 1);
  s += R(x - 3, hz - 74, 6, 66, SK.navy, 1); // mast
  s += L(x + 3, hz - 66, x + 14, hz - 24, SK.navy, 3); // krahu
  s += R(x - 7, hz - 60, 14, 10, SK.machineDk, 1.5); // çekiçi
  s += P(`M${x - 5} ${hz - 50} l10 0 l-5 6 z`, SK.navy);
  return s;
}

function excavator(x: number, hz: number, flip = false) {
  let s = '';
  s += R(x, hz - 9, 40, 9, SK.navy, 4.5);
  s += R(x + 4, hz - 26, 28, 18, SK.machine, 3);
  s += R(x + 18, hz - 24, 11, 10, SK.skyDk, 1.5);
  s += L(x + 6, hz - 24, x + 44, hz - 52, SK.navy, 4);
  s += L(x + 44, hz - 52, x + 60, hz - 20, SK.navy, 4);
  s += P(`M${x + 54} ${hz - 24} l14 0 l-3 10 l-9 0 z`, SK.navy);
  return flip ? G(s, `transform="translate(${2 * x + 68} 0) scale(-1 1)"`) : s;
}

function pencil(x: number, y: number, rot = -45) {
  return G(
    R(0, -3, 34, 6, SK.navy, 1.5) +
      R(4, -3, 5, 6, SK.machine) +
      P('M34 -3 l9 3 l-9 3 z', SK.machine) +
      P('M39.5 -1.2 l3.5 1.2 l-3.5 1.2 z', SK.navy),
    `transform="translate(${x} ${y}) rotate(${rot})"`,
  );
}

interface TelehandlerOpts {
  state?: State;
  load?: State;
  flip?: boolean;
}
function telehandler(x: number, hz: number, o: TelehandlerOpts = {}): string {
  const f = o.state === 'hl' ? SK.blue : SK.machine;
  if (o.flip) {
    const inner = telehandler(x, hz, { ...o, flip: false });
    return G(inner, `transform="translate(${2 * (x + 58)} 0) scale(-1 1)"`);
  }
  let s = '';
  s += C(x + 8, hz - 5, 5.5, SK.navy);
  s += C(x + 38, hz - 5, 5.5, SK.navy);
  s += C(x + 8, hz - 5, 2.2, SK.steelLt);
  s += C(x + 38, hz - 5, 2.2, SK.steelLt);
  s += R(x, hz - 20, 46, 13, f, 3);
  s += R(x + 4, hz - 32, 14, 13, f, 2);
  s += R(x + 6, hz - 30, 10, 8, SK.skyDk, 1);
  // krahu teleskopik
  s += L(x + 40, hz - 18, x + 80, hz - 52, SK.navy, 5);
  s += L(
    x + 46,
    hz - 23,
    x + 80,
    hz - 52,
    f === SK.blue ? SK.blueMd : SK.machineDk,
    2.4,
  );
  // pirunët + ngarkesa
  s += L(x + 80, hz - 52, x + 86, hz - 46, SK.navy, 3);
  s += L(x + 86, hz - 46, x + 100, hz - 46, SK.navy, 2.5);
  s += bundle(x + 86, hz - 47, 3, o.load === 'hl' ? 'hl' : 'done');
  return s;
}

function truck(x: number, hz: number, load = '') {
  let s = '';
  s += R(
    x + 28,
    hz - 24,
    62,
    14,
    SK.steelLt,
    1.5,
    `stroke="${SK.steelDk}" stroke-width="1.2"`,
  );
  s += R(x, hz - 30, 28, 22, SK.navy, 3);
  s += R(x + 4, hz - 27, 14, 9, SK.skyDk, 1.5);
  s += C(x + 12, hz - 5, 5.5, SK.navy);
  s += C(x + 44, hz - 5, 5.5, SK.navy);
  s += C(x + 76, hz - 5, 5.5, SK.navy);
  s += C(x + 12, hz - 5, 2, SK.steelLt);
  s += C(x + 44, hz - 5, 2, SK.steelLt);
  s += C(x + 76, hz - 5, 2, SK.steelLt);
  s += R(x, hz - 10, 90, 2.5, SK.navy);
  if (load) s += load;
  return s;
}

function bundle(x: number, yBottom: number, n = 4, state: State = 'done') {
  const f = state === 'hl' ? SK.blue : SK.steel,
    st = state === 'hl' ? SK.blue : SK.steelDk;
  let s = '';
  for (let i = 0; i < n; i++)
    s += `<rect x="${x + (i % 2) * 1.5}" y="${yBottom - 4 - i * 4}" width="30" height="3.6" rx="1" fill="${f}" stroke="${st}" stroke-width="0.9"/>`;
  s += L(x + 6, yBottom - 1, x + 6, yBottom - n * 4 - 2, SK.navy, 1);
  s += L(x + 25, yBottom - 1, x + 25, yBottom - n * 4 - 2, SK.navy, 1);
  return s;
}

function container(x: number, hz: number, state: State = 'done') {
  const f = state === 'hl' ? SK.blue : SK.steelDk;
  let s = R(x, hz - 30, 56, 30, f, 2);
  for (let i = 1; i < 8; i++)
    s += L(
      x + i * 7,
      hz - 28,
      x + i * 7,
      hz - 2,
      state === 'hl' ? SK.blueMd : SK.steel,
      1.2,
    );
  s += R(x + 44, hz - 27, 9, 24, state === 'hl' ? SK.blueMd : SK.steel, 1);
  s += L(x + 48.5, hz - 22, x + 48.5, hz - 7, SK.navy, 1);
  return s;
}

function fenceRun(
  x0: number,
  x1: number,
  hz: number,
  state: State = 'done',
  gateAt: number | null = null,
) {
  const f = state === 'hl' ? SK.blue : SK.steelDk;
  let s = '';
  const top = hz - 26;
  // rrjeta
  s += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${hz - top}" fill="none"/>`;
  for (let y = top + 4; y < hz; y += 5)
    s += L(x0, y, x1, y, f, 0.6, 'opacity="0.55"');
  for (let x = x0 + 4; x < x1; x += 5)
    s += L(x, top + 1, x, hz - 1, f, 0.6, 'opacity="0.55"');
  for (let x = x0; x <= x1; x += 18) s += L(x, top - 2, x, hz + 2, f, 2.4);
  s += L(x0, top, x1, top, f, 1.6);
  if (gateAt != null) {
    s += R(gateAt - 10, top - 1, 20, hz - top + 1, SK.ground);
    s += R(
      gateAt - 9,
      top + 2,
      18,
      hz - top - 3,
      'none',
      1,
      `stroke="${f}" stroke-width="1.8"`,
    );
    s += L(gateAt - 9, top + 2, gateAt + 9, hz - 1, f, 1.4);
    s += L(gateAt, top + 2, gateAt, hz - 1, f, 1.4);
  }
  return s;
}

function fenceRoll(x: number, hz: number, state: State = 'done') {
  const f = state === 'hl' ? SK.blue : SK.steelDk;
  let s = C(x, hz - 11, 11, SK.steelLt, `stroke="${f}" stroke-width="1.6"`);
  for (let i = -8; i <= 8; i += 4)
    s += L(x + i, hz - 21, x + i, hz - 1, f, 0.7, 'opacity="0.6"');
  for (let i = -8; i <= 8; i += 4)
    s += L(x - 10, hz - 11 + i, x + 10, hz - 11 + i, f, 0.7, 'opacity="0.6"');
  s += C(x, hz - 11, 3, SK.ground, `stroke="${f}" stroke-width="1.2"`);
  return s;
}

function tripod(x: number, hz: number) {
  let s = '';
  s += L(x, hz - 34, x - 12, hz, SK.navy, 1.8);
  s += L(x, hz - 34, x + 12, hz, SK.navy, 1.8);
  s += L(x, hz - 34, x + 2, hz - 2, SK.navy, 1.2);
  s += R(x - 5, hz - 44, 10, 10, SK.navy, 1.5);
  s += C(x + 5.5, hz - 39, 2.4, SK.blue);
  s += R(x - 2, hz - 48, 4, 4, SK.machine, 0.8);
  return s;
}
function prismPole(x: number, hz: number, state: State = 'done') {
  return (
    L(x, hz, x, hz - 40, SK.navy, 1.6) +
    C(
      x,
      hz - 42,
      4,
      state === 'hl' ? SK.blue : SK.steelLt,
      `stroke="${SK.navy}" stroke-width="1.2"`,
    )
  );
}
function peg(x: number, hz: number, state: State = 'hl', h = 14) {
  const f = state === 'hl' ? SK.blue : state === 'red' ? SK.red : SK.steelDk;
  return (
    L(x, hz + 2, x, hz - h, SK.navy, 1.6) + P(`M${x} ${hz - h} l9 3 l-9 3 z`, f)
  );
}
function pegTop(x: number, y: number, state: State = 'hl') {
  // piketa në pamje nga lart (pikë + flamur)
  const f = state === 'hl' ? SK.blue : SK.steelDk;
  return (
    C(x, y, 2.2, SK.navy) + P(`M${x} ${y} l0 -8 l6 2 l-6 2`, 'none', f, 1.4)
  );
}
function worker(x: number, hz: number, helmet: string = SK.machine) {
  let s = '';
  s += C(x, hz - 27, 4.2, SK.navy);
  s += P(`M${x - 5} ${hz - 27} a5 5 0 0 1 10 0 z`, helmet);
  s += R(x - 4.5, hz - 22, 9, 13, SK.blue, 2.5);
  s += L(x - 2.5, hz - 9, x - 3, hz, SK.navy, 3);
  s += L(x + 2.5, hz - 9, x + 3, hz, SK.navy, 3);
  return s;
}

/* kanali — prerje tërthore me shtresa; steps = sa shtresa janë vendosur (0–7), hl = cila theksohet */
function trenchSection(steps = 7, hl = 0) {
  const x0 = 62,
    x1 = 98,
    topY = 44,
    botY = 108,
    W = x1 - x0;
  const acX = [x0 + 7, x0 + 15] as const,
    dcX = [x0 + 23.5, x0 + 31] as const,
    cy = botY - 18;
  let s = '';
  s += R(0, topY, 160, 120 - topY, SK.soil);
  s += R(0, topY, 160, 3, SK.grass);
  s += R(x0, topY + 3, W, botY - topY - 3, SK.cut); // kanali i hapur
  const layer = (n: number, draw: (on: boolean) => string) => {
    if (steps >= n) s += draw(hl === n);
  };
  const outline = (x: number, y: number, w: number, h: number, on: boolean) =>
    on
      ? `<rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="1.5" fill="none" stroke="${SK.blue}" stroke-width="1.8"/>`
      : '';
  const strip = (on: boolean) =>
    R(x0 + 5, botY - 4, W - 10, 3, on ? SK.blue : SK.steelDk, 0.8);
  layer(1, (on) => strip(on) + outline(x0 + 5, botY - 4, W - 10, 3, on));
  layer(
    2,
    (on) =>
      R(x0, botY - 14, W, 14, SK.sand) +
      strip(hl === 1) +
      (on
        ? R(
            x0,
            botY - 14,
            W,
            14,
            'none',
            0,
            `stroke="${SK.blue}" stroke-width="1.8"`,
          )
        : ''),
  );
  layer(
    3,
    (on) =>
      acX
        .map(
          (cx) =>
            C(cx, cy, 3.8, on ? SK.blue : SK.cable) +
            C(cx, cy, 1.5, SK.steelLt),
        )
        .join('') +
      (on
        ? C(
            (acX[0] + acX[1]) / 2,
            cy,
            9,
            'none',
            `stroke="${SK.blue}" stroke-width="1.6" stroke-dasharray="2 1.5"`,
          )
        : ''),
  );
  layer(
    4,
    (on) =>
      dcX
        .map(
          (cx) =>
            C(
              cx,
              cy,
              4.2,
              on ? SK.blue : SK.steelLt,
              `stroke="${on ? SK.blue : SK.steelDk}" stroke-width="1.1"`,
            ) + C(cx, cy, 1.7, SK.cableDC),
        )
        .join('') +
      (on
        ? C(
            (dcX[0] + dcX[1]) / 2,
            cy,
            9,
            'none',
            `stroke="${SK.blue}" stroke-width="1.6" stroke-dasharray="2 1.5"`,
          )
        : ''),
  );
  layer(5, (on) => {
    let o = R(x0, botY - 32, W, 18, SK.sand, 0, 'opacity="0.93"');
    o +=
      acX.map((cx) => C(cx, cy, 3.8, SK.cable, 'opacity="0.3"')).join('') +
      dcX.map((cx) => C(cx, cy, 4.2, SK.steelDk, 'opacity="0.3"')).join('');
    if (on)
      o += R(
        x0,
        botY - 32,
        W,
        18,
        'none',
        0,
        `stroke="${SK.blue}" stroke-width="1.8"`,
      );
    return o;
  });
  layer(6, (on) => {
    let o = R(x0 + 2, botY - 37.5, W - 4, 4.5, SK.tape, 0.8);
    for (let x = x0 + 4; x < x1 - 4; x += 7)
      o += P(`M${x} ${botY - 37.5} l3 0 l-3 4.5 l-3 0 z`, SK.navy);
    if (on) o += outline(x0 + 2, botY - 37.5, W - 4, 4.5, true);
    return o;
  });
  layer(
    7,
    (on) =>
      R(x0, topY + 3, W, botY - 37.5 - topY - 3, on ? SK.soilDk : SK.soil) +
      (on
        ? R(
            x0,
            topY + 3,
            W,
            botY - 37.5 - topY - 3,
            'none',
            0,
            `stroke="${SK.blue}" stroke-width="1.8"`,
          )
        : '') +
      R(x0, topY, W, 3, SK.grass),
  );
  return s;
}

function trenchOpen(x0: number, x1: number, hz: number, depth = 24) {
  let s = R(x0, hz, x1 - x0, depth, SK.soilDk);
  s += R(x0, hz, x1 - x0, 3, SK.soil);
  s += P(`M${x0 - 34} ${hz} q17 -16 34 0 z`, SK.soil); // dheu i gërmuar
  return s;
}

function tsBuilding(x: number, hz: number, state: State = 'done') {
  const f = state === 'hl' ? SK.blue : SK.steelLt,
    s2 = state === 'hl' ? SK.blue : SK.steelDk;
  let s = R(
    x,
    hz - 38,
    50,
    38,
    f,
    2,
    `stroke="${s2}" stroke-width="1.4" ${ghostAttr(state)}`,
  );
  if (state !== 'ghost') {
    s += R(x - 2, hz - 42, 54, 5, SK.navy, 1);
    s += R(x + 6, hz - 26, 12, 26, state === 'hl' ? SK.blueMd : SK.steel, 1);
    s += P(
      `M${x + 34} ${hz - 30} l9 0 l-4.5 8 z`,
      'none',
      state === 'hl' ? SK.white : SK.navy,
      1.4,
    );
    s += P(
      `M${x + 39.5} ${hz - 27.5} l-1.5 2.5 l2 0 l-1.5 2.5`,
      'none',
      state === 'hl' ? SK.white : SK.navy,
      1.1,
    );
    s += R(x - 4, hz - 2, 58, 4, SK.steelDk, 0.5);
  }
  return s;
}

interface DocSheetOpts {
  header?: boolean;
  lines?: number;
  accent?: string;
}
function docSheet(
  x: number,
  y: number,
  w: number,
  h: number,
  o: DocSheetOpts = {},
) {
  let s = `<rect x="${x + 2}" y="${y + 2}" width="${w}" height="${h}" rx="2.5" fill="${SK.navy}" opacity="0.08"/>`;
  s += R(x, y, w, h, SK.paper, 2.5, `stroke="${SK.steel}" stroke-width="1"`);
  if (o.header !== false)
    s += R(x + 5, y + 5, w * 0.55, 3.5, o.accent || SK.navy, 1);
  const lines = o.lines ?? 5;
  for (let i = 0; i < lines; i++)
    s += R(x + 5, y + 13 + i * 6, w - 10 - (i % 3) * 7, 2.2, SK.steelLt, 1);
  return s;
}
function laptop(x: number, y: number, screenInner = '') {
  let s = R(x, y, 70, 44, SK.navy, 3);
  s += R(x + 4, y + 3, 62, 38, SK.sky, 1.5);
  s += R(x - 8, y + 44, 86, 5, SK.steelDk, 2);
  s += R(x + 28, y + 44, 14, 2, SK.steel, 1);
  return s + G(screenInner, `transform="translate(${x + 4} ${y + 3})"`);
}
function clipboard(x: number, y: number, inner = '') {
  let s = R(x, y, 44, 56, SK.navy, 3);
  s += R(x + 3, y + 5, 38, 48, SK.paper, 2);
  s += R(x + 14, y - 3, 16, 7, SK.steelDk, 2);
  return s + G(inner, `transform="translate(${x + 3} ${y + 5})"`);
}
function checkBadge(x: number, y: number, r = 7) {
  return (
    C(x, y, r, SK.green) +
    P(
      `M${x - r * 0.45} ${y} l${r * 0.3} ${r * 0.35} l${r * 0.6} -${r * 0.65}`,
      'none',
      SK.white,
      2,
    )
  );
}
function wrench(x: number, y: number, rot = -35, state: State = 'hl') {
  const f = state === 'hl' ? SK.blue : SK.navy;
  return G(
    P(`M0 0 l22 0`, 'none', f, 4) +
      C(-2, 0, 5.5, f) +
      C(-2, 0, 2.2, SK.sky) +
      C(24, 0, 5, f) +
      R(21, -2, 7, 4, SK.sky, 0.5),
    `transform="translate(${x} ${y}) rotate(${rot})"`,
  );
}
function tag(x: number, y: number, text: string, state: State = 'hl') {
  const f = state === 'hl' ? SK.blue : SK.white;
  let s = P(`M${x} ${y} l${22} 0 l5 5 l-5 5 l-22 0 z`, f, SK.navy, 1);
  s += C(x + 23.5, y + 5, 1.3, SK.sky);
  s += T(
    x + 10,
    y + 7.2,
    text,
    5.2,
    state === 'hl' ? SK.white : SK.navy,
    'middle',
    700,
  );
  return s;
}
function arrow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  f: string = SK.blue,
  w = 2,
) {
  const a = Math.atan2(y2 - y1, x2 - x1),
    h = 5;
  return (
    L(x1, y1, x2, y2, f, w) +
    P(
      `M${x2} ${y2} l${-h * Math.cos(a - 0.45)} ${-h * Math.sin(a - 0.45)} M${x2} ${y2} l${-h * Math.cos(a + 0.45)} ${-h * Math.sin(a + 0.45)}`,
      'none',
      f,
      w,
    )
  );
}
function planRows(
  x: number,
  y: number,
  cols: number,
  rows: number,
  state: State = 'done',
  gapX = 3,
  w = 16,
  h = 4,
  gapY = 7,
) {
  const f = state === 'hl' ? SK.blue : state === 'ghost' ? 'none' : SK.navy;
  let s = '';
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      s += `<rect x="${x + c * (w + gapX)}" y="${y + r * gapY}" width="${w}" height="${h}" rx="0.8" fill="${f}" ${state === 'ghost' ? `stroke="${SK.steelDk}" stroke-width="0.9" stroke-dasharray="2 1.5"` : ''}/>`;
  return s;
}
function parcel(d: string, state: State = 'hl') {
  return P(
    d,
    SK.white,
    state === 'hl' ? SK.blue : SK.steelDk,
    1.8,
    'stroke-dasharray="4 2.5"',
  );
}
const PARCEL_D = 'M22 28 L128 20 L142 92 L34 104 Z';

/* ============================  SKICAT  ============================ */
/** One drawing per phase and sub-step, by blueprint code ("F3", "F3.1"). */
export const SKICAT: Record<string, () => string> = {};

/* ---- 1 Projektimi ---- */
SKICAT.P1 = () =>
  scene(
    parcel(PARCEL_D) +
      planRows(40, 40, 4, 6, 'ghost', 3, 16, 4, 8) +
      C(118, 36, 7, SK.sun) +
      pencil(28, 108, -42),
    { paper: true, ground: false, sun: false, label: 'Projektimi' },
  );
SKICAT['P1.1'] = () =>
  scene(
    parcel(PARCEL_D) +
      (
        [
          [22, 28],
          [128, 20],
          [142, 92],
          [34, 104],
        ] as const
      )
        .map(([x, y]) => C(x, y, 3.6, SK.blue) + C(x, y, 1.4, SK.white))
        .join('') +
      L(22, 28, 128, 20, SK.blue, 1) +
      T(75, 18, '312 m', 6.5, SK.blue) +
      T(
        146,
        58,
        '210 m',
        6.5,
        SK.blue,
        'start',
        700,
        'transform="rotate(80 146 58)"',
      ) +
      T(84, 68, 'Parcela', 7, SK.ink, 'middle', 600),
    { paper: true, ground: false, sun: false, label: 'Kufijtë e parcelës' },
  );
SKICAT['P1.2'] = () =>
  scene(
    docSheet(28, 18, 104, 88, { lines: 0 }) +
      T(80, 50, '1.22', 22, SK.blue) +
      T(80, 64, 'MWp', 9, SK.navy) +
      [0, 1, 2, 3, 4]
        .map((i) =>
          R(
            44 + i * 15,
            92 - (8 + i * 4),
            10,
            8 + i * 4,
            i === 4 ? SK.blue : SK.blueLt,
            1,
          ),
        )
        .join('') +
      L(40, 92, 122, 92, SK.steel, 1),
    { paper: true, ground: false, sun: false, label: 'Kapaciteti instalues' },
  );
SKICAT['P1.3'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(40, 36, 4, 7, 'hl', 3, 16, 4, 8) +
      R(
        118,
        70,
        8,
        8,
        'none',
        1,
        `stroke="${SK.blue}" stroke-width="1.4" stroke-dasharray="2 1.5"`,
      ) +
      T(136, 76, 'INV', 5, SK.blue, 'start'),
    { paper: true, ground: false, sun: false, label: 'Draft projekti' },
  );

/* ---- 2 Ofertimi ---- */
SKICAT.P2 = () =>
  scene(
    docSheet(24, 16, 84, 92, { lines: 7 }) +
      C(118, 86, 18, SK.blue) +
      T(118, 92, '€', 18, SK.white),
    { paper: true, ground: false, sun: false, label: 'Ofertimi' },
  );
SKICAT['P2.1'] = () =>
  scene(
    (() => {
      let s = R(
        20,
        20,
        120,
        80,
        SK.paper,
        3,
        `stroke="${SK.steel}" stroke-width="1"`,
      );
      for (let r = 0; r < 6; r++) {
        s += L(20, 34 + r * 11, 140, 34 + r * 11, SK.steelLt, 1);
      }
      s += R(20, 20, 120, 11, SK.navy, 3);
      s += L(86, 31, 86, 100, SK.steelLt, 1);
      s += L(112, 31, 112, 100, SK.steelLt, 1);
      ['Panele', 'Pila', 'Beams', 'Inverterë', 'Kabllo AC', 'Rrethojë'].forEach(
        (t, i) => (s += T(26, 42 + i * 11, t, 5.2, SK.ink, 'start', 600)),
      );
      ['2080', '280', '40', '10', '850', '620'].forEach(
        (t, i) => (s += T(108, 42 + i * 11, t, 5.4, SK.navy, 'end', 700)),
      );
      ['copë', 'copë', 'tab.', 'copë', 'm', 'm'].forEach(
        (t, i) => (s += T(116, 42 + i * 11, t, 4.8, SK.blue, 'start', 600)),
      );
      s += T(26, 28, 'PARAMASA', 5, SK.white, 'start');
      return s;
    })(),
    { paper: true, ground: false, sun: false, label: 'Paramasa' },
  );
SKICAT['P2.2'] = () =>
  scene(
    docSheet(40, 14, 84, 92, { lines: 6, accent: SK.blue }) +
      L(50, 92, 92, 92, SK.navy, 1) +
      P('M52 90 q6 -10 12 -2 t14 -2', 'none', SK.navy, 1.2) +
      C(108, 84, 13, SK.blue) +
      T(108, 89, '€', 13, SK.white),
    { paper: true, ground: false, sun: false, label: 'Oferta' },
  );

/* ---- 3 Pull-out ---- */
function pullOutRig(x: number, hz: number, hl = true) {
  let s = pile(x, hz - 26, hz, 'done', 5, 26);
  s += L(x - 26, hz, x - 26, hz - 50, SK.navy, 2.4);
  s += L(x + 26, hz, x + 26, hz - 50, SK.navy, 2.4);
  s += L(x - 30, hz - 50, x + 30, hz - 50, SK.navy, 3);
  s += R(x - 5, hz - 44, 10, 12, hl ? SK.blue : SK.steelDk, 1.5); // xheku hidraulik
  s += L(x, hz - 32, x, hz - 26, SK.navy, 2);
  s += arrow(x + 40, hz - 10, x + 40, hz - 44, hl ? SK.blue : SK.navy, 2.4);
  s += C(
    x - 42,
    hz - 36,
    9,
    SK.paper,
    `stroke="${SK.navy}" stroke-width="1.6"`,
  );
  s += L(x - 42, hz - 36, x - 37, hz - 42, SK.red, 1.4);
  s += T(x - 42, hz - 20, 'kN', 6, SK.navy);
  return s;
}
SKICAT.P3 = () => scene(pullOutRig(80, 86), { label: 'Pull Out Testi' });
SKICAT['P3.1'] = () =>
  scene(
    pullOutRig(80, 86, true) +
      R(0, 100, 160, 20, SK.soilDk, 0, 'opacity="0.35"') +
      T(14, 112, 'toka', 6, SK.white, 'start', 600),
    { label: 'Testimi i tokës' },
  );
SKICAT['P3.2'] = () =>
  scene(
    clipboard(
      58,
      26,
      [0, 1, 2, 3, 4]
        .map((i) =>
          R(
            4 + i * 7,
            40 - ([18, 26, 14, 30, 22][i] ?? 0),
            5,
            [18, 26, 14, 30, 22][i] ?? 0,
            i === 3 ? SK.blue : SK.blueLt,
            0.8,
          ),
        )
        .join('') +
        L(3, 41, 35, 41, SK.steel, 1) +
        T(19, 9, 'kN', 6, SK.navy),
    ) + checkBadge(108, 78, 8),
    {
      paper: true,
      ground: false,
      sun: false,
      label: 'Përmbledhja e rezultateve',
    },
  );
SKICAT['P3.3'] = () =>
  scene(
    docSheet(18, 34, 44, 54, { lines: 4 }) +
      arrow(68, 60, 94, 60, SK.blue, 2.6) +
      R(
        100,
        36,
        46,
        52,
        SK.white,
        3,
        `stroke="${SK.navy}" stroke-width="1.4"`,
      ) +
      R(100, 36, 46, 9, SK.navy, 3) +
      T(123, 43, 'ISOTEC', 5.5, SK.white) +
      C(123, 66, 10, 'none', `stroke="${SK.blue}" stroke-width="2"`) +
      L(130, 73, 138, 81, SK.blue, 2.4) +
      T(123, 69, 'kN', 5.5, SK.blue),
    { paper: true, ground: false, sun: false, label: 'Dërgimi tek Isotec' },
  );

/* ---- 4 Matjet gjeodezike ---- */
SKICAT.P4 = () =>
  scene(
    P('M0 100 q40 -8 80 0 t80 0', 'none', SK.groundDk, 1.2) +
      P('M0 110 q40 -8 80 0 t80 0', 'none', SK.groundDk, 1.2) +
      tripod(46, 86) +
      prismPole(124, 86, 'hl') +
      L(50, 46, 122, 44, SK.blue, 1, 'stroke-dasharray="3 2"') +
      worker(136, 86),
    { label: 'Matjet gjeodezike' },
  );

/* ---- 5 Projektimi i sistemit ---- */
SKICAT.P5 = () =>
  scene(
    laptop(
      45,
      24,
      planRows(6, 6, 3, 4, 'done', 2, 15, 3.5, 7) +
        R(50, 24, 7, 7, SK.blue, 1) +
        L(50, 27, 26, 27, SK.blue, 1, 'stroke-dasharray="2 1.5"'),
    ) + pencil(14, 104, -38),
    {
      paper: true,
      ground: false,
      sun: false,
      label: 'Projektimi i sistemit solar',
    },
  );
SKICAT['P5.1'] = () =>
  scene(
    docSheet(26, 16, 108, 90, { lines: 0 }) +
      T(
        62,
        58,
        '1.20',
        15,
        SK.dim,
        'middle',
        700,
        'text-decoration="line-through"',
      ) +
      arrow(78, 54, 94, 54, SK.blue, 2) +
      T(118, 58, '1.22', 15, SK.blue) +
      T(80, 74, 'MWp', 8, SK.navy) +
      T(80, 90, 'nëse ndryshon nga oferta', 5.5, SK.ink, 'middle', 500),
    { paper: true, ground: false, sun: false, label: 'Kapaciteti i saktë' },
  );
SKICAT['P5.2'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(36, 34, 2, 7, 'hl', 3, 17, 4, 8) +
      planRows(80, 36, 2, 7, 'hl', 3, 17, 4, 8) +
      T(54, 30, 'A', 6, SK.blue) +
      T(98, 32, 'B', 6, SK.blue) +
      L(36, 98, 36, 106, SK.navy, 1) +
      L(36, 102, 56, 102, SK.navy, 1) +
      L(56, 98, 56, 106, SK.navy, 1) +
      T(46, 112, '4,6 m', 5, SK.navy),
    { paper: true, ground: false, sun: false, label: 'Situacioni' },
  );
SKICAT['P5.3'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(36, 34, 2, 7, 'done', 3, 17, 4, 8) +
      planRows(80, 36, 2, 7, 'done', 3, 17, 4, 8) +
      [38, 76, 82, 118]
        .map((x, i) => R(x, [92, 94, 96, 90][i] ?? 92, 6, 6, SK.blue, 1))
        .join('') +
      P(
        'M41 98 L41 104 L124 100 L124 94',
        'none',
        SK.blue,
        1.6,
        'stroke-dasharray="3 2"',
      ) +
      R(
        124,
        76,
        12,
        12,
        SK.white,
        1,
        `stroke="${SK.blue}" stroke-width="1.6"`,
      ) +
      T(130, 85, 'TS', 5.5, SK.blue),
    {
      paper: true,
      ground: false,
      sun: false,
      label: 'Pozicionimi i inverterëve dhe kanaleve',
    },
  );
SKICAT['P5.4'] = () =>
  scene(
    docSheet(30, 14, 100, 92, { lines: 0 }) +
      ['Pila', 'Beams', 'Purlina', 'Panele', 'Inverterë', 'Kabllo DC']
        .map(
          (t, i) =>
            R(
              38,
              26 + i * 12,
              6,
              6,
              SK.white,
              1,
              `stroke="${SK.blue}" stroke-width="1.2"`,
            ) +
            P(`M39.5 ${29 + i * 12} l1.6 1.8 l3 -3.6`, 'none', SK.blue, 1.2) +
            T(48, 31.5 + i * 12, t, 5.6, SK.ink, 'start', 600) +
            T(
              120,
              31.5 + i * 12,
              ['280', '40', '120', '2080', '10', '3400 m'][i] ?? '',
              5.6,
              SK.navy,
              'end',
              700,
            ),
        )
        .join(''),
    { paper: true, ground: false, sun: false, label: 'Lista e materialeve' },
  );
SKICAT['P5.5'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(40, 38, 3, 5, 'ghost', 4, 20, 4, 10) +
      (() => {
        let s = '';
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 4; c++) {
            const x = 40 + c * 24,
              y = 40 + r * 10;
            s +=
              L(x - 2.5, y, x + 2.5, y, SK.blue, 1.2) +
              L(x, y - 2.5, x, y + 2.5, SK.blue, 1.2);
          }
        return s;
      })() +
      R(104, 84, 40, 14, SK.white, 2, `stroke="${SK.navy}" stroke-width="1"`) +
      T(124, 93, 'X · Y · Z', 5.5, SK.navy),
    {
      paper: true,
      ground: false,
      sun: false,
      label: 'Pikat e konstruksionit për gjeodetin',
    },
  );

/* ---- 6 Porosia ---- */
SKICAT.P6 = () =>
  scene(
    truck(22, 86, bundle(56, 62, 4) + R(90, 50, 16, 12, SK.machine, 1)) +
      C(132, 70, 10, SK.blue) +
      P('M127 70 l3.5 3.5 l7 -7', 'none', SK.white, 2.2),
    { label: 'Porosia e materialeve' },
  );
SKICAT['P6.1'] = () =>
  scene(
    R(30, 82, 50, 5, SK.soilDk, 1) +
      bundle(40, 82, 6, 'hl') +
      docSheet(100, 30, 40, 52, { lines: 4 }) +
      checkBadge(136, 78, 7) +
      T(55, 98, 'konstruksioni', 6, SK.navy),
    { label: 'Porosia e konstruksionit' },
  );
SKICAT['P6.2'] = () =>
  scene(
    R(36, 54, 30, 32, SK.machine, 2) +
      R(70, 54, 30, 32, SK.machine, 2) +
      R(36, 54, 64, 5, SK.machineDk, 1) +
      inverterBox(44, 62, 14, 18, 'hl') +
      inverterBox(78, 62, 14, 18, 'hl') +
      docSheet(110, 30, 34, 46, { lines: 3 }) +
      checkBadge(140, 74, 6) +
      T(68, 98, 'inverterët', 6, SK.navy),
    { label: 'Porosia e inverterëve' },
  );
SKICAT['P6.3'] = () =>
  scene(
    fenceRoll(44, 86, 'hl') +
      fenceRoll(68, 86, 'hl') +
      bundle(84, 86, 3, 'hl') +
      docSheet(120, 30, 30, 44, { lines: 3 }) +
      checkBadge(146, 72, 6) +
      T(70, 100, 'rrethoja', 6, SK.navy),
    { label: 'Porosia e rrethojës' },
  );
SKICAT['P6.4'] = () =>
  scene(
    R(
      40,
      26,
      80,
      68,
      SK.white,
      6,
      `stroke="${SK.blue}" stroke-width="2" stroke-dasharray="5 3"`,
    ) +
      C(80, 56, 12, SK.blueXl) +
      L(80, 48, 80, 64, SK.blue, 2.6) +
      L(72, 56, 88, 56, SK.blue, 2.6) +
      T(80, 84, 'etj.', 7, SK.ink, 'middle', 600),
    { paper: true, ground: false, sun: false, label: 'Porosi të tjera' },
  );

/* ---- 7 Piketimi ---- */
SKICAT.P7 = () =>
  scene(
    tripod(34, 86) +
      [70, 92, 114, 136].map((x) => peg(x, 86, 'hl')).join('') +
      L(38, 44, 136, 70, SK.blue, 1, 'stroke-dasharray="3 2"') +
      worker(150, 86),
    { label: 'Piketimi' },
  );
SKICAT['P7.1'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      (
        [
          [22, 28],
          [128, 20],
          [142, 92],
          [34, 104],
        ] as const
      )
        .map(([x, y]) => pegTop(x, y, 'hl'))
        .join(''),
    { paper: true, ground: false, sun: false, label: 'Piketimi i kufijve' },
  );
SKICAT['P7.2'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      P(
        'M30 36 L120 28 L134 88 L40 96 Z',
        'none',
        SK.blue,
        1.2,
        'stroke-dasharray="2 2"',
      ) +
      (
        [
          [30, 36],
          [75, 32],
          [120, 28],
          [127, 58],
          [134, 88],
          [87, 92],
          [40, 96],
          [35, 66],
        ] as const
      )
        .map(([x, y]) => pegTop(x, y, 'hl'))
        .join('') +
      R(80, 90, 14, 5, SK.blue, 1) +
      T(87, 102, 'porta', 5, SK.blue),
    { paper: true, ground: false, sun: false, label: 'Piketimi i rrethojës' },
  );
SKICAT['P7.3'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(40, 38, 3, 5, 'ghost', 4, 20, 4, 10) +
      (() => {
        let s = '';
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 4; c++)
            s += pegTop(40 + c * 24, 40 + r * 10, 'hl');
        return s;
      })(),
    { paper: true, ground: false, sun: false, label: 'Piketimi i tabelave' },
  );

/* ---- 8.1 Përgatitja e punishtes ---- */
SKICAT.F1 = () =>
  scene(
    container(6, 86) +
      telehandler(66, 86, { load: 'done' }) +
      bundle(120, 86, 3) +
      peg(150, 86, 'done', 10),
    { label: 'Përgatitja e punishtes' },
  );
SKICAT['F1.1'] = () =>
  scene(container(8, 86, 'hl') + truck(72, 86, '') + peg(68, 86, 'done', 10), {
    label: 'Kontejneri',
  });
SKICAT['F1.2'] = () =>
  scene(
    telehandler(30, 86, { state: 'hl', load: 'done' }) +
      arrow(130, 60, 150, 60, SK.blue, 2.2),
    { label: 'Teleskopi' },
  );
SKICAT['F1.3'] = () =>
  scene(
    truck(2, 86, bundle(40, 62, 3)) +
      telehandler(44, 86, { load: 'hl', flip: true }),
    { label: 'Shkarkimi i konstruksionit' },
  );
SKICAT['F1.4'] = () =>
  scene(
    truck(-12, 86, fenceRoll(38, 62, 'done')) +
      fenceRoll(100, 86, 'hl') +
      fenceRoll(122, 86, 'hl') +
      L(140, 86, 140, 56, SK.blue, 2.4) +
      L(146, 86, 146, 56, SK.blue, 2.4) +
      L(152, 86, 152, 56, SK.blue, 2.4),
    { label: 'Shkarkimi i rrethojës' },
  );

/* ---- 8.2 Rrethimi ---- */
SKICAT.F2 = () =>
  scene(
    fenceRun(8, 152, 86, 'hl', 110) +
      peg(8, 86, 'done', 10) +
      peg(152, 86, 'done', 10) +
      worker(30, 86),
    { label: 'Rrethimi i parcelës' },
  );

/* ---- 8.3 Konstruksioni ---- */
SKICAT.F3 = () =>
  scene(
    tableSide(8, 86, { piles: 'done', beam: 'hl', purlins: 'hl', xShort: 'hl' })
      .svg + pileDriver(104, 86),
    { label: 'Montimi i konstruksionit' },
  );
SKICAT['F3.1'] = () =>
  scene(
    tableSide(20, 86, { piles: 'hl', beam: 'ghost' }).svg +
      pileDriver(74, 86) +
      L(42, 86, 42, 104, SK.navy, 1) +
      L(39, 86, 45, 86, SK.navy, 1) +
      L(39, 104, 45, 104, SK.navy, 1) +
      T(46, 97, '1,6 m', 5, SK.navy, 'start'),
    { label: 'Ngulitja e pilave' },
  );
SKICAT['F3.2'] = () =>
  scene(
    tableSide(30, 86, { piles: 'done', beam: 'hl', purlins: 'ghost' }).svg +
      worker(118, 86),
    { label: 'Montimi i Beams' },
  );
SKICAT['F3.3'] = () =>
  scene(
    tableSide(30, 86, { piles: 'done', beam: 'done', purlins: 'hl' }).svg +
      worker(118, 86),
    { label: 'Montimi i purlinave' },
  );
SKICAT['F3.4'] = () =>
  scene(
    tableSide(30, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      xShort: 'hl',
    }).svg + T(82, 110, 'veri – jug', 5.5, SK.ink, 'middle', 600),
    { label: 'X-at e shkurtër' },
  );
SKICAT['F3.5'] = () =>
  scene(
    tableFront(44, 86, { piles: 'done', rail: 'done', xLong: 'hl' }) +
      T(80, 110, 'lindje – perëndim', 5.5, SK.ink, 'middle', 600),
    { label: 'X-at e gjatë' },
  );
SKICAT['F3.6'] = () => {
  const t = tableSide(14, 86, {
    piles: 'done',
    beam: 'done',
    purlins: 'done',
    xShort: 'done',
  });
  const joints: [number, number][] = [
    [t.fx, t.fT],
    [t.bx, t.bT],
    ...[0.08, 0.5, 0.92].map((k) => t.pt(k, 0)),
  ];
  return scene(
    t.svg +
      joints
        .map(([x, y]) =>
          C(x, y, 2.6, SK.machine, `stroke="${SK.navy}" stroke-width="1"`),
        )
        .join('') +
      wrench(104, 60, -30) +
      checkBadge(140, 84, 8),
    { label: 'Testimi dhe shënjëzimi i bulonave' },
  );
};

/* ---- 8.4 Panelet ---- */
SKICAT.F4 = () =>
  scene(
    tableSide(14, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      xShort: 'done',
      panels: 'hl',
    }).svg +
      worker(118, 86) +
      G(
        R(-9, -3, 18, 6, SK.blue, 0.8) + L(-9, 0, 9, 0, SK.frame, 0.8),
        'transform="translate(104 58) rotate(-27)"',
      ) +
      arrow(100, 50, 90, 44, SK.blue, 1.6),
    { label: 'Montimi i paneleve' },
  );
SKICAT['F4.1'] = () =>
  scene(
    R(16, 60, 54, 10, SK.panel, 1) +
      R(90, 60, 54, 10, SK.panel, 1) +
      L(16, 60, 70, 60, SK.frame, 1.5) +
      L(90, 60, 144, 60, SK.frame, 1.5) +
      R(72, 48, 16, 8, SK.blue, 1.5) +
      L(80, 56, 80, 72, SK.blue, 3) +
      R(74, 50, 12, 4, SK.blueMd, 1) + // mesore (mid-clamp)
      R(6, 48, 12, 8, SK.blue, 1.5) +
      L(10, 56, 10, 72, SK.blue, 3) +
      R(142, 48, 12, 8, SK.blue, 1.5) +
      L(148, 56, 148, 72, SK.blue, 3) + // fundore
      L(0, 73, 160, 73, SK.steelDk, 3) +
      wrench(104, 30, 20) +
      T(80, 92, 'mesore  ·  fundore', 6, SK.navy) +
      T(80, 102, 'momenti i shtrëngimit', 5.5, SK.ink, 'middle', 500),
    {
      paper: true,
      ground: false,
      sun: false,
      label: 'Testimi i bulonave të mesoreve dhe fundoreve',
    },
  );

/* ---- 8.5 Inverterët ---- */
SKICAT.F5 = () =>
  scene(
    tableSide(6, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      panels: 'done',
      profiles: 'done',
      inverter: 'hl',
      tray: 'hl',
    }).svg,
    { label: 'Montimi i inverterëve' },
  );
SKICAT['F5.1'] = () =>
  scene(
    tableSide(6, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      panels: 'done',
      profiles: 'hl',
      inverter: 'ghost',
    }).svg + worker(122, 86),
    { label: 'Profilet mbajtëse' },
  );
SKICAT['F5.2'] = () =>
  scene(
    tableSide(6, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      panels: 'done',
      profiles: 'done',
      inverter: 'hl',
    }).svg + worker(122, 86),
    { label: 'Montimi i inverterëve' },
  );
SKICAT['F5.3'] = () =>
  scene(
    tableSide(6, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      panels: 'done',
      profiles: 'done',
      inverter: 'done',
      tray: 'hl',
    }).svg,
    { label: 'Kanalet metalike të kabllove' },
  );

/* ---- 8.6 Hapja e kanaleve ---- */
SKICAT.F6 = () =>
  scene(
    trenchOpen(60, 104, 86) + excavator(94, 86, true) + peg(20, 86, 'done', 10),
    { label: 'Hapja e kanaleve' },
  );
SKICAT['F6.1'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(36, 34, 2, 7, 'done', 3, 17, 4, 8) +
      planRows(80, 36, 2, 7, 'done', 3, 17, 4, 8) +
      P(
        'M41 98 L41 104 L124 100 L124 94',
        'none',
        SK.blue,
        2.4,
        'stroke-dasharray="4 2.5"',
      ) +
      (
        [
          [41, 104],
          [82, 102],
          [124, 100],
        ] as const
      )
        .map(([x, y]) => pegTop(x, y, 'hl'))
        .join('') +
      R(
        124,
        76,
        12,
        12,
        SK.white,
        1,
        `stroke="${SK.steelDk}" stroke-width="1.4"`,
      ) +
      T(130, 85, 'TS', 5.5, SK.steelDk),
    { paper: true, ground: false, sun: false, label: 'Traseja e kanalit' },
  );
SKICAT['F6.2'] = () =>
  scene(
    parcel(PARCEL_D, 'done') +
      planRows(36, 34, 2, 7, 'done', 3, 17, 4, 8) +
      planRows(80, 36, 2, 7, 'done', 3, 17, 4, 8) +
      P(
        'M41 98 L41 104 L124 100 L124 94',
        'none',
        SK.steelDk,
        1.6,
        'stroke-dasharray="3 2"',
      ) +
      R(122, 74, 16, 16, SK.blue, 1.5) +
      T(130, 85, 'TS', 6, SK.white) +
      (
        [
          [122, 74],
          [138, 74],
          [138, 90],
          [122, 90],
        ] as const
      )
        .map(([x, y]) => pegTop(x, y, 'hl'))
        .join(''),
    {
      paper: true,
      ground: false,
      sun: false,
      label: 'Pozicioni i trafostacionit',
    },
  );

/* ---- 8.7 Punimet në kanal ---- */
SKICAT.F7 = () =>
  scene(
    trenchSection(7, 0) +
      T(80, 20, 'prerje tërthore', 6.5, SK.ink, 'middle', 600) +
      T(80, 32, '7 shtresa, nga fundi lart', 5.5, SK.ink, 'middle', 500),
    { ground: false, sun: false, label: 'Punimet në kanal' },
  );
['F7.1', 'F7.2', 'F7.3', 'F7.4', 'F7.5', 'F7.6', 'F7.7'].forEach((id, i) => {
  const labels = [
    'shiriti i tokëzimit',
    'rëra — shtresa 1',
    'kabllot AC',
    'kabllot DC në gypa',
    'rëra — shtresa 2',
    'shiriti sinjalizues',
    'mbulimi i kanalit',
  ];
  const label = labels[i] ?? '';
  SKICAT[id] = () =>
    scene(
      trenchSection(i + 1, i + 1) +
        T(80, 26, `${i + 1}. ${label}`, 7.5, SK.blue, 'middle', 700),
      { ground: false, sun: false, label },
    );
});

/* ---- 8.8 Senzorët ---- */
SKICAT.F8 = () =>
  scene(
    tableSide(4, 86, {
      piles: 'done',
      beam: 'done',
      purlins: 'done',
      panels: 'done',
    }).svg +
      L(122, 86, 122, 44, SK.navy, 2) +
      G(
        R(-9, -3, 18, 5, SK.blue, 1) + P('M-5 -3 a5 5 0 0 1 10 0 z', SK.white),
        'transform="translate(122 44) rotate(-27)"',
      ) +
      P('M140 60 l0 -22', 'none', SK.navy, 1.6) +
      P('M133 38 l14 0 M136 34 l8 0', 'none', SK.blue, 1.6) +
      C(140, 62, 2.4, SK.blue),
    { label: 'Montimi i senzorëve' },
  );

/* ---- 8.9 Trafostacioni ---- */
SKICAT.F9 = () =>
  scene(
    R(34, 86, 84, 7, SK.steelDk, 0.5) +
      tsBuilding(50, 86, 'hl') +
      worker(132, 86) +
      P('M24 92 L8 92 L8 84', 'none', SK.cable, 2.4) +
      T(14, 80, 'AC', 5, SK.navy),
    { label: 'Objekti i trafostacionit' },
  );

/* ---- 8.10 Lidhjet ---- */
function inverterClose(acState: State, dcState: State) {
  let s = inverterBox(60, 30, 40, 50, 'done');
  s += R(66, 36, 28, 8, SK.navy, 1);
  s += C(70, 40, 1.6, SK.green);
  // DC nga lart (dy stringje)
  const dc =
    dcState === 'hl' ? SK.blue : dcState === 'ghost' ? SK.steelDk : SK.cableDC;
  s += P('M70 30 L70 8', 'none', dc, 2.4, ghostAttr(dcState));
  s += P('M78 30 L78 8', 'none', dc, 2.4, ghostAttr(dcState));
  s += T(74, 6, 'DC', 6, dc);
  // AC nga poshtë
  const ac =
    acState === 'hl' ? SK.blue : acState === 'ghost' ? SK.steelDk : SK.cable;
  s += P('M80 80 L80 100 L124 100 L124 112', 'none', ac, 3, ghostAttr(acState));
  s += T(94, 95, 'AC', 6, ac);
  return s;
}
SKICAT.F10 = () =>
  scene(inverterClose('hl', 'hl'), {
    ground: false,
    sun: false,
    label: 'Lidhjet e kabllove',
  });
SKICAT['F10.1'] = () =>
  scene(inverterClose('hl', 'ghost'), {
    ground: false,
    sun: false,
    label: 'Lidhjet AC në inverterë',
  });
SKICAT['F10.2'] = () =>
  scene(
    inverterClose('done', 'hl') +
      C(108, 20, 7, SK.white, `stroke="${SK.navy}" stroke-width="1.4"`) +
      L(108, 20, 112, 15, SK.red, 1.4) +
      T(108, 34, 'Voc', 5, SK.navy),
    { ground: false, sun: false, label: 'Lidhjet DC në inverterë' },
  );
SKICAT['F10.3'] = () =>
  scene(
    inverterBox(14, 50, 14, 18, 'done') +
      inverterBox(36, 50, 14, 18, 'done') +
      inverterBox(58, 50, 14, 18, 'done') +
      P('M21 68 L21 80 L102 80 L102 74', 'none', SK.blue, 2.6) +
      P('M43 68 L43 80', 'none', SK.blue, 2.6) +
      P('M65 68 L65 80', 'none', SK.blue, 2.6) +
      tsBuilding(90, 86, 'done') +
      T(60, 92, 'AC', 6, SK.blue),
    { label: 'Lidhjet AC në trafostacion' },
  );

/* ---- 8.11 Punët përfundimtare ---- */
SKICAT.F11 = () =>
  scene(
    inverterBox(30, 30, 40, 50, 'done') +
      tag(36, 20, 'INV 03') +
      P('M40 30 L40 10', 'none', SK.cableDC, 2) +
      P('M48 30 L48 10', 'none', SK.cableDC, 2) +
      tag(60, 8, 'S-12') +
      P('M50 80 L50 98 L120 98', 'none', SK.cable, 3) +
      [70, 82, 94].map((x) => R(x - 1.2, 94.5, 2.4, 7, SK.blue, 0.6)).join('') +
      R(118, 92, 10, 12, SK.blue, 1.5) +
      R(
        128,
        94,
        20,
        8,
        SK.steelLt,
        1,
        `stroke="${SK.steelDk}" stroke-width="1"`,
      ),
    { ground: false, sun: false, label: 'Punët përfundimtare' },
  );
SKICAT['F11.1'] = () =>
  scene(
    inverterBox(60, 30, 40, 50, 'done') +
      tag(66, 18, 'INV 03') +
      T(80, 100, 'emërtimi i inverterit', 6, SK.navy),
    { ground: false, sun: false, label: 'Emërtimet e inverterëve' },
  );
SKICAT['F11.2'] = () =>
  scene(
    P('M20 60 L140 60', 'none', SK.cableDC, 3) +
      P('M20 76 L140 76', 'none', SK.cableDC, 3) +
      tag(40, 44, 'S-11') +
      tag(100, 44, 'S-12') +
      L(52, 54, 52, 60, SK.navy, 1) +
      L(112, 54, 112, 60, SK.navy, 1) +
      T(80, 100, 'etiketë në të dy skajet', 6, SK.navy),
    { ground: false, sun: false, label: 'Emërtimet e stringjeve' },
  );
SKICAT['F11.3'] = () =>
  scene(
    R(
      20,
      52,
      90,
      16,
      SK.steelLt,
      3,
      `stroke="${SK.steelDk}" stroke-width="1.2"`,
    ) +
      P('M30 60 L100 60', 'none', SK.cableDC, 2.2) +
      R(106, 48, 16, 24, SK.blue, 3) +
      P('M122 60 L140 60', 'none', SK.cableDC, 2.2) +
      P('M136 36 q-6 8 0 12 q6 -4 0 -12 z', SK.blueMd) +
      L(130, 34, 144, 50, SK.red, 1.8) +
      T(80, 96, 'gypi DC i izoluar në skaj', 6, SK.navy),
    { ground: false, sun: false, label: 'Izolimet e gypave DC' },
  );
SKICAT['F11.4'] = () =>
  scene(
    P('M10 56 Q80 44 150 56', 'none', SK.cable, 3) +
      P('M10 62 Q80 50 150 62', 'none', SK.cableDC, 3) +
      P('M10 68 Q80 56 150 68', 'none', SK.cable, 3) +
      [40, 80, 120]
        .map((x) => R(x - 2, 44 + (x === 80 ? -2 : 0), 4, 26, SK.blue, 1.2))
        .join('') +
      T(80, 100, 'fasheta UV çdo ~1 m', 6, SK.navy),
    { ground: false, sun: false, label: 'Fashetimi i kabllove' },
  );
SKICAT['F11.5'] = SKICAT['P6.4']!;

/* ---- 8.12 Komisionimi ---- */
SKICAT.F12 = () =>
  scene(
    inverterBox(24, 34, 36, 46, 'done') +
      C(32, 42, 2.4, SK.green) +
      R(30, 48, 24, 6, SK.navy, 1) +
      T(42, 52.6, '110 kW', 4.6, SK.green) +
      R(74, 40, 26, 40, SK.navy, 3) +
      R(78, 44, 18, 12, SK.sky, 1.5) +
      T(87, 52.5, '1000 V', 4.4, SK.navy) +
      C(82, 66, 2.6, SK.red) +
      C(92, 66, 2.6, SK.navy) +
      P('M82 69 q-6 16 -14 20', 'none', SK.red, 1.4) +
      P('M92 69 q6 16 14 20', 'none', SK.navy, 1.4) +
      clipboard(
        108,
        30,
        [0, 1, 2]
          .map(
            (i) =>
              R(
                4,
                8 + i * 12,
                6,
                6,
                SK.white,
                1,
                `stroke="${SK.green}" stroke-width="1.2"`,
              ) +
              P(`M5.5 ${11 + i * 12} l1.6 1.8 l3 -3.6`, 'none', SK.green, 1.3) +
              R(13, 10 + i * 12, 20, 2.2, SK.steelLt, 1),
          )
          .join(''),
      ) +
      C(20, 20, 7, SK.sun),
    { ground: false, sun: false, label: 'Komisionimi' },
  );

/** Every id that has a drawing, in blueprint order. */
export const SKETCH_IDS: readonly string[] = Object.keys(SKICAT);

/* fallback */
/** The SVG for a phase or sub-step code; a dashed "skicë" placeholder for an unknown id. */
export function sketch(id: string): string {
  const f = SKICAT[id];
  if (!f)
    return scene(
      R(
        50,
        36,
        60,
        48,
        SK.white,
        6,
        `stroke="${SK.steelDk}" stroke-width="1.5" stroke-dasharray="4 3"`,
      ) + T(80, 64, 'skicë', 7, SK.ink),
      { paper: true, ground: false, sun: false },
    );
  return f();
}
