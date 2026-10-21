import PDFDocument from 'pdfkit';
import { OFFER_COMPANY } from '../engineer/offer-pdf';

// The stock manager's week as a PDF (A4, standard fonts, the app's
// colours, the stage report's look): what left the warehouse and for
// which projects, what came in, what got damaged, what is short now and
// what is on its way.

const C = {
  navy: '#101545',
  navyMuted: '#9AA3C7',
  primaryFg: '#1A47B8',
  primarySoft: '#EAF1FF',
  accent: '#FFC93C',
  ink: '#14182F',
  muted: '#626470',
  faint: '#80828E',
  line: '#E6E4DD',
  surface: '#F7F6F2',
  successFg: '#0B6B43',
  successSoft: '#E8F7EF',
  warningFg: '#8A4B00',
  warningSoft: '#FFF4E0',
  dangerFg: '#B4232A',
  dangerSoft: '#FDECEC',
  white: '#FFFFFF',
};
const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';

type Tone = 'ok' | 'warn' | 'bad' | 'mute';
const TONE: Record<Tone, { fg: string; soft: string }> = {
  ok: { fg: C.successFg, soft: C.successSoft },
  warn: { fg: C.warningFg, soft: C.warningSoft },
  bad: { fg: C.dangerFg, soft: C.dangerSoft },
  mute: { fg: C.muted, soft: C.surface },
};

/** One row of a table: main text, a small line under it, the right side. */
export interface StockWeekRow {
  text: string;
  detail: string | null;
  right: string;
  tone?: Tone;
}

export interface StockWeekPdfData {
  /** "Java 43, 19–25 tetor 2026". */
  weekLabel: string;
  generatedAt: string;
  tiles: { label: string; value: string; note: string; tone: Tone }[];
  sections: { title: string; empty: string; rows: StockWeekRow[] }[];
}

// The standard PDF fonts know Latin-1 only: no arrows or ticks.
const safe = (v: string) =>
  v.replace(/→/g, '->').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

export async function buildStockWeekPdf(
  data: StockWeekPdfData,
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 50, bottom: 60, left: 48, right: 48 },
    bufferPages: true,
    info: { Title: `Stoku · ${data.weekLabel}`, Author: OFFER_COMPANY },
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
  const bottom = () => doc.page.height - doc.page.margins.bottom;

  const text = (
    value: string,
    x: number,
    y: number,
    o: {
      font?: string;
      size?: number;
      color?: string;
      width?: number;
      align?: 'left' | 'right';
    } = {},
  ) => {
    doc
      .font(o.font ?? REGULAR)
      .fontSize(o.size ?? 10)
      .fillColor(o.color ?? C.ink);
    doc.text(safe(value), x, y, {
      width: o.width,
      align: o.align,
      lineGap: 1,
      lineBreak: o.width !== undefined,
    });
  };
  const heightOf = (value: string, width: number, size = 10) => {
    doc.font(REGULAR).fontSize(size);
    return doc.heightOfString(safe(value), { width, lineGap: 1 });
  };
  const pill = (label: string, x: number, y: number, tone: Tone) => {
    doc.font(BOLD).fontSize(8);
    const w = doc.widthOfString(safe(label)) + 12;
    doc.roundedRect(x - w, y, w, 16, 8).fill(TONE[tone].soft);
    text(label, x - w + 6, y + 4.2, {
      font: BOLD,
      size: 8,
      color: TONE[tone].fg,
    });
  };
  const ensure = (room: number) => {
    if (doc.y + room > bottom()) {
      doc.addPage();
      doc.y = doc.page.margins.top;
    }
  };

  // ---- Header band
  doc.rect(0, 0, doc.page.width, 78).fill(C.navy);
  doc.circle(L + 11, 39, 11).fill(C.accent);
  text('ACE Solar Energy', L + 30, 26, {
    font: BOLD,
    size: 16,
    color: C.white,
  });
  text('Raporti javor i stokut', L + 30, 45, { size: 9.5, color: C.navyMuted });
  text(data.weekLabel, L, 26, {
    font: BOLD,
    size: 11,
    color: C.white,
    width: W,
    align: 'right',
  });
  text(`Krijuar më ${data.generatedAt}`, L, 44, {
    size: 9,
    color: C.navyMuted,
    width: W,
    align: 'right',
  });

  // ---- Title
  let y = 104;
  text('STOKU', L, y, { font: BOLD, size: 8.5, color: C.primaryFg });
  text(data.weekLabel, L, y + 13, { font: BOLD, size: 22, color: C.navy });
  y += 50;

  // ---- Tiles
  const gap = 10;
  const tileW = (W - gap * (data.tiles.length - 1)) / data.tiles.length;
  data.tiles.forEach((t, i) => {
    const x = L + i * (tileW + gap);
    doc
      .roundedRect(x, y, tileW, 64, 8)
      .lineWidth(0.8)
      .fillAndStroke(C.white, C.line);
    text(t.label, x + 12, y + 10, {
      size: 8,
      color: C.muted,
      width: tileW - 24,
    });
    text(t.value, x + 12, y + 24, {
      font: BOLD,
      size: 18,
      color:
        t.tone === 'bad'
          ? C.dangerFg
          : t.tone === 'warn'
            ? C.warningFg
            : C.navy,
    });
    text(t.note, x + 12, y + 47, {
      size: 7.5,
      color: C.faint,
      width: tileW - 24,
    });
  });
  doc.y = y + 64;

  // ---- Sections
  for (const section of data.sections) {
    // The title stays with its first row (or its empty line).
    ensure(120);
    doc.y += 20;
    const sy = doc.y;
    doc.roundedRect(L, sy + 1, 4, 14, 2).fill(C.accent);
    text(section.title, L + 12, sy, { font: BOLD, size: 13, color: C.navy });
    doc.font(BOLD).fontSize(13);
    const tw = doc.widthOfString(safe(section.title));
    doc.font(BOLD).fontSize(7.5);
    const count = String(section.rows.length);
    const cw = doc.widthOfString(count) + 12;
    doc.roundedRect(L + 20 + tw, sy + 0.5, cw, 15.5, 7.75).fill(C.primarySoft);
    text(count, L + 26 + tw, sy + 4.7, {
      font: BOLD,
      size: 7.5,
      color: C.primaryFg,
    });
    doc.y = sy + 24;

    if (section.rows.length === 0) {
      const ey = doc.y;
      doc.roundedRect(L, ey, W, 26, 6).fill(C.surface);
      text(section.empty, L + 12, ey + 8.5, { size: 9.5, color: C.muted });
      doc.y = ey + 32;
      continue;
    }

    const rightW = 140;
    const textW = W - rightW - 20;
    section.rows.forEach((row, i) => {
      const h =
        heightOf(row.text, textW) +
        (row.detail ? heightOf(row.detail, textW, 8.5) + 2 : 0) +
        14;
      ensure(h);
      const ry = doc.y;
      if (i > 0) {
        doc
          .moveTo(L, ry)
          .lineTo(R, ry)
          .lineWidth(0.6)
          .strokeColor(C.line)
          .stroke();
      }
      text(row.text, L + 4, ry + 7, { size: 10, color: C.ink, width: textW });
      if (row.detail) {
        text(row.detail, L + 4, doc.y + 1, {
          size: 8.5,
          color: C.muted,
          width: textW,
        });
      }
      if (row.tone) {
        pill(row.right, R - 2, ry + 7, row.tone);
      } else {
        text(row.right, R - rightW, ry + 8, {
          font: BOLD,
          size: 10,
          color: C.ink,
          width: rightW - 2,
          align: 'right',
        });
      }
      doc.y = ry + h;
    });
  }

  // ---- Footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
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
      `${OFFER_COMPANY} · Raporti javor i stokut · ${data.weekLabel}`,
      L,
      fy,
      {
        size: 7.5,
        color: C.faint,
        width: W - 80,
      },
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
