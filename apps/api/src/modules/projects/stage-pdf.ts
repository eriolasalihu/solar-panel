import { ChecklistState } from '@prisma/client';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { sq } from 'date-fns/locale';
import PDFDocument from 'pdfkit';
import { OFFER_COMPANY } from '../engineer/offer-pdf';

// One stage of a project as a PDF (A4, standard fonts, the app's colours):
// a navy band, the 9 stages with this one marked, the key facts and
// counts, what was ticked off, the team's notes, what happened on the
// other tabs while the project was in the stage, and room to sign.

// The web theme's colours (apps/web/src/assets/styles/theme.css).
const C = {
  navy: '#101545',
  navyMuted: '#9AA3C7',
  primary: '#2667FF',
  primaryFg: '#1A47B8',
  primarySoft: '#EAF1FF',
  accent: '#FFC93C',
  accentSoft: '#FFF6DA',
  ink: '#14182F',
  muted: '#626470',
  faint: '#80828E',
  line: '#E6E4DD',
  lineStrong: '#CFCCC2',
  surface: '#F7F6F2',
  success: '#0D8550',
  successFg: '#0B6B43',
  successSoft: '#E8F7EF',
  warning: '#D97706',
  warningFg: '#8A4B00',
  warningSoft: '#FFF4E0',
  dangerFg: '#B4232A',
  dangerSoft: '#FDECEC',
  white: '#FFFFFF',
};

const TONE = {
  success: { fg: C.successFg, soft: C.successSoft },
  warning: { fg: C.warningFg, soft: C.warningSoft },
  danger: { fg: C.dangerFg, soft: C.dangerSoft },
};

const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';

type Person = { fullName: string } | null;

export interface StagePdfLine {
  date: string;
  text: string;
  detail: string | null;
  person: Person;
  tone: 'success' | 'warning' | 'danger' | null;
}

export interface StagePdfData {
  project: {
    code: string;
    title: string;
    client: string;
    location: string | null;
    manager: string | null;
  };
  stage: { number: number; label: string; total: number };
  /** Every stage's label, in order, for the strip. */
  stages: string[];
  /** The project's current stage number. */
  currentNumber: number;
  /** Finished, the current one, or not reached yet. */
  state: 'done' | 'current' | 'future';
  periods: { from: Date; to: Date | null }[];
  checklist: {
    label: string;
    state: ChecklistState;
    note: string | null;
    doneAt: Date | null;
    doneBy: Person;
  }[];
  notes: { text: string; author: Person; createdAt: Date }[];
  /** In the order they are printed, with their titles. */
  sections: { title: string; lines: StagePdfLine[] }[];
}

/** "7 tetor 2026" (month names are lowercase). */
const sqDate = (d: Date) =>
  format(d, 'd MMMM yyyy', { locale: sq }).toLowerCase();
const sqShort = (d: Date) => format(d, 'dd.MM.yyyy');
const sqShortTime = (d: Date) => format(d, 'dd.MM.yyyy HH:mm');

// The standard PDF fonts only know Latin-1 (WinAnsi): ë, ç, «» are there,
// arrows and ticks are not.
const safe = (value: string) =>
  value
    .replace(/→/g, '->')
    .replace(/✓/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');

const lineDate = (date: string) =>
  date.includes('T') ? sqShortTime(new Date(date)) : sqShort(parseISO(date));

const STATE_PILL = {
  done: { text: 'FAZA U KRYE', ...TONE.success },
  current: { text: 'FAZA AKTUALE', ...TONE.warning },
  future: { text: 'ENDE PA FILLUAR', fg: C.muted, soft: C.surface },
} as const;

const slugify = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const stagePdfFileName = (data: StagePdfData) =>
  `faza-${data.stage.number}-${slugify(data.stage.label)}-${data.project.code}.pdf`;

/** Whole days in the stage, every visit added up; at least 1 each. */
const daysIn = (periods: StagePdfData['periods']) =>
  periods.reduce(
    (sum, p) =>
      sum + Math.max(1, differenceInCalendarDays(p.to ?? new Date(), p.from)),
    0,
  );

export async function buildStagePdf(data: StagePdfData): Promise<Buffer> {
  const { project, stage } = data;
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 50, bottom: 60, left: 48, right: 48 },
    bufferPages: true,
    info: {
      Title: `${project.title}: faza «${stage.label}»`,
      Author: OFFER_COMPANY,
    },
  });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const L = doc.page.margins.left;
  const W = doc.page.width - L - doc.page.margins.right;
  const R = L + W;
  const pageBottom = () => doc.page.height - doc.page.margins.bottom;

  // ---------- Small drawing helpers ----------

  const text = (
    value: string,
    x: number,
    y: number,
    opts: {
      font?: string;
      size?: number;
      color?: string;
      width?: number;
      align?: 'left' | 'right' | 'center';
      lineGap?: number;
    } = {},
  ) => {
    doc
      .font(opts.font ?? REGULAR)
      .fontSize(opts.size ?? 10)
      .fillColor(opts.color ?? C.ink);
    doc.text(safe(value), x, y, {
      width: opts.width,
      align: opts.align,
      lineGap: opts.lineGap ?? 1,
      lineBreak: opts.width !== undefined,
    });
  };
  const heightOf = (
    value: string,
    width: number,
    font = REGULAR,
    size = 10,
    lineGap = 1,
  ) => {
    doc.font(font).fontSize(size);
    return doc.heightOfString(safe(value), { width, lineGap });
  };
  /** A rounded label: "FAZA U KRYE". Returns its width. */
  const pill = (
    label: string,
    x: number,
    y: number,
    colors: { fg: string; soft: string },
    size = 7.5,
  ) => {
    doc.font(BOLD).fontSize(size);
    const w = doc.widthOfString(safe(label)) + 12;
    doc.roundedRect(x, y, w, size + 8, (size + 8) / 2).fill(colors.soft);
    text(label, x + 6, y + 4.2, { font: BOLD, size, color: colors.fg });
    return w;
  };
  const tick = (x: number, y: number, size: number, color: string) => {
    doc
      .moveTo(x + size * 0.24, y + size * 0.52)
      .lineTo(x + size * 0.43, y + size * 0.71)
      .lineTo(x + size * 0.77, y + size * 0.31)
      .lineWidth(size * 0.13)
      .lineCap('round')
      .lineJoin('round')
      .strokeColor(color)
      .stroke();
  };
  const rule = (y: number) =>
    doc.moveTo(L, y).lineTo(R, y).lineWidth(0.6).strokeColor(C.line).stroke();
  /** Starts a new page when less than `room` points are left. */
  const ensure = (room: number) => {
    if (doc.y + room > pageBottom()) {
      doc.addPage();
      doc.y = doc.page.margins.top;
    }
  };
  /** A section title with a yellow mark and a count. */
  /** `room`: what must fit under it too, so a title never ends a page. */
  const sectionTitle = (title: string, count?: number, room = 70) => {
    ensure(room);
    doc.y += 18;
    const y = doc.y;
    doc.roundedRect(L, y + 1, 4, 14, 2).fill(C.accent);
    text(title, L + 12, y, { font: BOLD, size: 13, color: C.navy });
    if (count !== undefined) {
      doc.font(BOLD).fontSize(13);
      const w = doc.widthOfString(safe(title));
      pill(String(count), L + 12 + w + 8, y + 0.5, {
        fg: C.primaryFg,
        soft: C.primarySoft,
      });
    }
    doc.y = y + 24;
  };
  const emptyLine = (value: string) => {
    ensure(30);
    const y = doc.y;
    doc.roundedRect(L, y, W, 26, 6).fill(C.surface);
    text(value, L + 12, y + 8.5, { size: 9.5, color: C.muted });
    doc.y = y + 32;
  };

  // ---------- Header band ----------

  const bandH = 78;
  doc.rect(0, 0, doc.page.width, bandH).fill(C.navy);
  doc.circle(L + 11, 39, 11).fill(C.accent); // a small sun for the brand
  text('ACE Solar Energy', L + 30, 26, {
    font: BOLD,
    size: 16,
    color: C.white,
  });
  text('Raport i fazës së projektit', L + 30, 45, {
    size: 9.5,
    color: C.navyMuted,
  });
  text(project.code, L, 26, {
    font: BOLD,
    size: 11,
    color: C.white,
    width: W,
    align: 'right',
  });
  text(`Krijuar më ${sqDate(new Date())}`, L, 44, {
    size: 9,
    color: C.navyMuted,
    width: W,
    align: 'right',
  });

  // ---------- Title ----------

  let y = bandH + 26;
  text(`FAZA ${stage.number} NGA ${stage.total}`, L, y, {
    font: BOLD,
    size: 8.5,
    color: C.primaryFg,
  });
  y += 13;
  text(stage.label, L, y, { font: BOLD, size: 26, color: C.navy });
  doc.font(BOLD).fontSize(26);
  const titleW = doc.widthOfString(safe(stage.label));
  pill(
    STATE_PILL[data.state].text,
    L + titleW + 12,
    y + 7,
    STATE_PILL[data.state],
    8,
  );
  y += 34;
  text(project.title, L, y, { font: BOLD, size: 12.5, color: C.ink });
  y += 28;

  // ---------- The 9 stages ----------

  const n = data.stages.length;
  const step = W / n;
  const cy = y + 12;
  for (let i = 0; i < n; i++) {
    const num = i + 1;
    const cx = L + step * i + step / 2;
    if (i > 0) {
      doc
        .moveTo(cx - step + 14, cy)
        .lineTo(cx - 14, cy)
        .lineWidth(2)
        .lineCap('round')
        .strokeColor(num <= data.currentNumber ? C.success : C.line)
        .stroke();
    }
    const isThis = num === stage.number;
    if (isThis) doc.circle(cx, cy, 14).fill(C.primarySoft);
    if (num < data.currentNumber) {
      doc.circle(cx, cy, 9).fill(C.success);
      tick(cx - 6, cy - 6, 12, C.white);
    } else {
      if (num === data.currentNumber) doc.circle(cx, cy, 9).fill(C.accent);
      else
        doc.circle(cx, cy, 9).lineWidth(1).fillAndStroke(C.white, C.lineStrong);
      text(String(num), cx - 9, cy - 3.6, {
        font: BOLD,
        size: 8,
        color: num === data.currentNumber ? C.navy : C.faint,
        width: 18,
        align: 'center',
      });
    }
    if (isThis) {
      doc.circle(cx, cy, 13).lineWidth(1.6).strokeColor(C.primary).stroke();
    }
    text(data.stages[i], cx - step / 2 + 1, cy + 19, {
      font: isThis ? BOLD : REGULAR,
      size: 7,
      color: isThis ? C.primaryFg : num <= data.currentNumber ? C.ink : C.faint,
      width: step - 2,
      align: 'center',
      lineGap: 0,
    });
  }
  y = cy + 46;

  // ---------- Key facts ----------

  const period =
    data.periods.length === 0
      ? 'Ende pa arritur'
      : data.periods
          .map((p) =>
            p.to
              ? `${sqShort(p.from)} – ${sqShort(p.to)}`
              : `Që nga ${sqShort(p.from)}`,
          )
          .join(', ');
  const days = data.periods.length ? daysIn(data.periods) : null;
  const facts: [string, string][] = [
    ['Klienti', project.client],
    ['Vendi', project.location ?? '–'],
    ['Përgjegjës', project.manager ?? '–'],
    ['Periudha', period],
    [
      'Kohëzgjatja',
      days === null ? '–' : days === 1 ? '1 ditë' : `${days} ditë`,
    ],
    ['Kodi i projektit', project.code],
  ];
  const colW = W / 3;
  const factsH = 84;
  doc.roundedRect(L, y, W, factsH, 8).fill(C.surface);
  facts.forEach(([label, value], i) => {
    const fx = L + 14 + colW * (i % 3);
    const fy = y + 14 + Math.floor(i / 3) * 36;
    text(label.toUpperCase(), fx, fy, { font: BOLD, size: 7, color: C.faint });
    text(value, fx, fy + 11, {
      font: BOLD,
      size: 9.5,
      color: C.ink,
      width: colW - 22,
    });
  });
  y += factsH + 12;

  // ---------- Counts ----------

  const doneCount = data.checklist.filter(
    (c) => c.state === ChecklistState.DONE,
  ).length;
  const total = data.checklist.length;
  const linesIn = (title: string) =>
    data.sections.find((s) => s.title === title)?.lines.length ?? 0;
  const tiles: { label: string; value: string; bar?: number }[] = [
    {
      label: 'Lista e kontrollit',
      value: `${doneCount} / ${total}`,
      bar: total ? doneCount / total : 0,
    },
    { label: 'Shënime', value: String(data.notes.length) },
    { label: 'Kërkesa për material', value: String(linesIn('Materiali')) },
    { label: 'Probleme', value: String(linesIn('Problemet')) },
  ];
  const gap = 10;
  const tileW = (W - gap * (tiles.length - 1)) / tiles.length;
  const tileH = 56;
  tiles.forEach((t, i) => {
    const tx = L + i * (tileW + gap);
    doc
      .roundedRect(tx, y, tileW, tileH, 8)
      .lineWidth(0.8)
      .fillAndStroke(C.white, C.line);
    text(t.label, tx + 12, y + 10, { size: 8, color: C.muted });
    text(t.value, tx + 12, y + 23, { font: BOLD, size: 17, color: C.navy });
    if (t.bar !== undefined) {
      const bx = tx + 12;
      const bw = tileW - 24;
      doc.roundedRect(bx, y + tileH - 11, bw, 4, 2).fill(C.line);
      if (t.bar > 0) {
        doc
          .roundedRect(bx, y + tileH - 11, Math.max(4, bw * t.bar), 4, 2)
          .fill(t.bar >= 1 ? C.success : C.warning);
      }
    }
  });
  doc.y = y + tileH + 4;

  // ---------- Checklist ----------

  sectionTitle('Lista e kontrollit', total);
  if (total === 0) emptyLine('Faza nuk ka pika në listë.');
  const rightW = 150;
  data.checklist.forEach((c, i) => {
    const textW = W - 26 - rightW - 8;
    const sub = c.state === ChecklistState.PARTIAL && c.note ? c.note : null;
    const h =
      Math.max(
        heightOf(c.label, textW) +
          (sub ? heightOf(sub, textW, REGULAR, 8.5) + 2 : 0),
        14,
      ) + 15;
    ensure(h);
    const ry = doc.y;
    if (i > 0) rule(ry);
    const by = ry + 7.5;
    if (c.state === ChecklistState.DONE) {
      doc.roundedRect(L + 2, by, 14, 14, 3.5).fill(C.success);
      tick(L + 2, by, 14, C.white);
    } else if (c.state === ChecklistState.PARTIAL) {
      doc.roundedRect(L + 2, by, 14, 14, 3.5).fill(C.warningSoft);
      doc.roundedRect(L + 5, by + 5.8, 8, 2.4, 1.2).fill(C.warning);
    } else {
      doc
        .roundedRect(L + 2.5, by + 0.5, 13, 13, 3.5)
        .lineWidth(1.1)
        .strokeColor(C.lineStrong)
        .stroke();
    }
    text(c.label, L + 26, ry + 9, { size: 10, color: C.ink, width: textW });
    if (sub) {
      text(sub, L + 26, doc.y + 1, {
        size: 8.5,
        color: C.warningFg,
        width: textW,
      });
    }
    const right =
      c.state === ChecklistState.DONE
        ? [c.doneAt && sqShort(c.doneAt), c.doneBy?.fullName]
            .filter(Boolean)
            .join(' · ') || 'Kryer'
        : c.state === ChecklistState.PARTIAL
          ? 'Pjesërisht'
          : 'Pa kryer';
    text(right, R - rightW, ry + 10, {
      size: 8.5,
      color:
        c.state === ChecklistState.TODO
          ? C.dangerFg
          : c.state === ChecklistState.PARTIAL
            ? C.warningFg
            : C.muted,
      width: rightW,
      align: 'right',
    });
    doc.y = ry + h;
  });

  // ---------- Notes ----------

  sectionTitle('Shënimet e ekipit', data.notes.length);
  if (data.notes.length === 0) emptyLine('Nuk ka shënime për këtë fazë.');
  for (const note of data.notes) {
    const innerW = W - 30;
    const meta = [note.author?.fullName, sqShortTime(note.createdAt)]
      .filter(Boolean)
      .join(' · ');
    const h = heightOf(note.text, innerW, REGULAR, 10, 2) + 34;
    ensure(h + 8);
    const ny = doc.y;
    doc.roundedRect(L, ny, W, h, 6).fill(C.accentSoft);
    doc.rect(L, ny, 3.5, h).fill(C.accent);
    text(meta, L + 16, ny + 10, { font: BOLD, size: 8, color: C.warningFg });
    text(note.text, L + 16, ny + 23, {
      size: 10,
      color: C.ink,
      width: innerW,
      lineGap: 2,
    });
    doc.y = ny + h + 8;
  }

  // ---------- The other tabs ----------

  const filled = data.sections.filter((s) => s.lines.length > 0);
  const quiet = data.sections.filter((s) => s.lines.length === 0);
  const dateW = 84;
  const personW = 92;
  const textX = L + 8 + dateW;
  const colTextW = W - dateW - personW - 24;
  for (const section of filled) {
    // The title, the column headings and the first row stay together.
    sectionTitle(section.title, section.lines.length, 130);
    const hy = doc.y;
    doc.roundedRect(L, hy, W, 18, 4).fill(C.surface);
    text('DATA', L + 8, hy + 6, { font: BOLD, size: 7, color: C.faint });
    text('ÇFARË', textX, hy + 6, { font: BOLD, size: 7, color: C.faint });
    text('KUSH', R - personW - 8, hy + 6, {
      font: BOLD,
      size: 7,
      color: C.faint,
      width: personW,
      align: 'right',
    });
    doc.y = hy + 20;

    section.lines.forEach((l, i) => {
      const h =
        heightOf(l.text, colTextW, REGULAR, 9.5) +
        (l.detail ? heightOf(l.detail, colTextW, REGULAR, 8.5) + 2 : 0) +
        13;
      ensure(h);
      const ry = doc.y;
      if (i > 0) rule(ry);
      text(lineDate(l.date), L + 8, ry + 7.5, { size: 8.5, color: C.muted });
      text(l.text, textX, ry + 7, { size: 9.5, color: C.ink, width: colTextW });
      if (l.detail) {
        text(l.detail, textX, doc.y + 1, {
          size: 8.5,
          color: l.tone ? TONE[l.tone].fg : C.muted,
          width: colTextW,
        });
      }
      text(l.person?.fullName ?? '–', R - personW - 8, ry + 7.5, {
        size: 8.5,
        color: C.muted,
        width: personW,
        align: 'right',
      });
      doc.y = ry + h;
    });
  }
  if (quiet.length > 0 && data.periods.length > 0) {
    ensure(40);
    doc.y += 18;
    const qy = doc.y;
    const lead = 'Pa lëvizje gjatë kësaj faze:';
    text(lead, L, qy + 3.5, { size: 9, color: C.muted });
    doc.font(REGULAR).fontSize(9);
    let px = L + doc.widthOfString(safe(lead)) + 8;
    for (const s of quiet) {
      px += pill(s.title, px, qy, { fg: C.muted, soft: C.surface }, 8) + 5;
    }
    doc.y = qy + 22;
  }

  // ---------- Signatures ----------

  ensure(84);
  doc.y += 36;
  const sy = doc.y;
  const sigW = (W - 40) / 2;
  ['Përgatiti', 'Kontrolloi'].forEach((label, i) => {
    const sx = L + i * (sigW + 40);
    doc
      .moveTo(sx, sy + 26)
      .lineTo(sx + sigW, sy + 26)
      .lineWidth(0.8)
      .strokeColor(C.lineStrong)
      .stroke();
    text(`${label} (emri, nënshkrimi, data)`, sx, sy + 32, {
      size: 8,
      color: C.faint,
    });
  });

  // ---------- Footer on every page ----------

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Writing under the bottom margin would start a new page.
    const margin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const fy = doc.page.height - 34;
    doc
      .moveTo(L, fy - 9)
      .lineTo(R, fy - 9)
      .lineWidth(0.6)
      .strokeColor(C.line)
      .stroke();
    text(
      `${OFFER_COMPANY} · ${project.code} · ${project.title} · Faza «${stage.label}»`,
      L,
      fy,
      { size: 7.5, color: C.faint, width: W - 80 },
    );
    text(`Faqja ${i + 1} / ${range.count}`, R - 80, fy, {
      size: 7.5,
      color: C.faint,
      width: 80,
      align: 'right',
    });
    doc.page.margins.bottom = margin;
  }

  doc.end();
  return done;
}
