import PDFDocument from 'pdfkit';
import { OFFER_COMPANY } from '../engineer/offer-pdf';
import { PROJECT_TIMEZONE } from './shared/terreni-blueprint';
import type {
  ArchiveDay,
  ArchiveRow,
  AutoCheck,
  AutoCheckCode,
  NoWorkReasonCode,
  ReportSheet,
  ReportStatusLabel,
  SheetUnitState,
} from './shared/terreni-types';

// Raporti nga terreni as a PDF (SPEC §6.6), on the letterhead of the
// stage PDF (projects/stage-pdf.ts): one report is its sheet without the
// buttons, photos included; one day is the archive day, then every
// report's sheet on its own page. A4, standard fonts, the app's colours.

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
  lineStrong: '#CFCCC2',
  surface: '#F7F6F2',
  successFg: '#0B6B43',
  successSoft: '#E8F7EF',
  warningFg: '#8A4B00',
  warningSoft: '#FFF4E0',
  dangerFg: '#B4232A',
  dangerSoft: '#FDECEC',
  white: '#FFFFFF',
};
type Tone = { fg: string; soft: string };
const SUCCESS: Tone = { fg: C.successFg, soft: C.successSoft };
const WARNING: Tone = { fg: C.warningFg, soft: C.warningSoft };
const DANGER: Tone = { fg: C.dangerFg, soft: C.dangerSoft };
const PRIMARY: Tone = { fg: C.primaryFg, soft: C.primarySoft };
const SOFT: Tone = { fg: C.muted, soft: C.surface };

const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';

// The words of the web sheet (web …/report-sheet/sheetText.ts).
const STATUS: Record<ReportStatusLabel, { label: string; tone: Tone }> = {
  per_shqyrtim: { label: 'Për shqyrtim', tone: PRIMARY },
  miratuar: { label: 'Miratuar', tone: SUCCESS },
  miratuar_me_korrigjim: { label: 'Miratuar me korrigjim', tone: SUCCESS },
  kthyer: { label: 'Kthyer për korrigjim', tone: DANGER },
  zevendesuar: { label: 'Zëvendësuar', tone: SOFT },
};
const CHECK_TITLE: Record<AutoCheckCode, string> = {
  vendi: 'Vendi',
  sasia: 'Sasia',
  radha: 'Radha e punës',
  fotot: 'Fotot',
  ritmi: 'Ritmi',
  koha: 'Koha',
};
const CHECK_ORDER: AutoCheckCode[] = [
  'vendi',
  'sasia',
  'radha',
  'fotot',
  'ritmi',
  'koha',
];
const LEVEL_RANK = { block: 0, warn: 1, ok: 2 } as const;
const LEVEL_TONE = { ok: SUCCESS, warn: WARNING, block: DANGER } as const;
export const NO_WORK_REASON_TEXT: Record<NoWorkReasonCode, string> = {
  shi: 'Mot i keq (shi, borë, erë)',
  material: 'Mungon materiali',
  ekipi: 'Mungon ekipi',
  vendim: 'Pritet një vendim',
  tjeter: 'Arsye tjetër',
};
const WEEKDAYS = [
  'e diel',
  'e hënë',
  'e martë',
  'e mërkurë',
  'e enjte',
  'e premte',
  'e shtunë',
];
const MONTHS = [
  'janar',
  'shkurt',
  'mars',
  'prill',
  'maj',
  'qershor',
  'korrik',
  'gusht',
  'shtator',
  'tetor',
  'nëntor',
  'dhjetor',
];

// The standard PDF fonts only know Latin-1 (WinAnsi).
const safe = (value: string) =>
  value
    .replace(/→/g, '->')
    .replace(/✓/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...');

/** "2026-11-24" -> "e martë, 24 nëntor 2026". */
export const longDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return `${WEEKDAYS[wd]}, ${d} ${MONTHS[m! - 1]} ${y}`;
};
const time = (instant: string) =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: PROJECT_TIMEZONE,
  }).format(new Date(instant));
const dayOf = (instant: string) =>
  new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: PROJECT_TIMEZONE,
  }).format(new Date(instant));
const qty = (n: number) =>
  Number.isInteger(n)
    ? String(n)
    : n.toFixed(2).replace(/0+$/, '').replace('.', ',');
const pct = (n: number) => `${Math.round(n * 100)}%`;
const crew = (n: number) => (n === 1 ? '1 punëtor' : `${n} punëtorë`);

/** A photo the PDF can draw: JPEG or PNG bytes; anything else is skipped. */
export const drawableImage = (bytes: Buffer | null) =>
  !!bytes &&
  bytes.length > 4 &&
  ((bytes[0] === 0xff && bytes[1] === 0xd8) ||
    (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e));

export interface PdfSheet {
  sheet: ReportSheet;
  /** Photo id -> bytes (null: not uploaded or not readable). */
  photos: Map<number, Buffer | null>;
}

const slug = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const reportPdfFileName = (s: ReportSheet) =>
  `raporti-${s.reportNo}-${slug(s.report.projectTitle)}-${s.report.reportDate}.pdf`;
export const dayPdfFileName = (date: string) => `raportet-${date}.pdf`;

/** One report: its sheet, photos included. */
export const buildReportPdf = (item: PdfSheet, now = new Date()) =>
  build(
    {
      title: `Raporti nr. ${item.sheet.reportNo} · ${item.sheet.report.projectTitle}`,
      footer: `${item.sheet.report.projectTitle} · Raporti nr. ${item.sheet.reportNo}`,
      bandRight: `Raporti nr. ${item.sheet.reportNo}`,
    },
    now,
    (p) => p.sheet(item),
  );

/** One day of the archive: the day, then each report's sheet. */
export const buildDayPdf = (
  day: ArchiveDay,
  sheets: PdfSheet[],
  now = new Date(),
) =>
  build(
    {
      title: `Raportet nga terreni · ${longDay(day.date)}`,
      footer: `Raportet nga terreni · ${longDay(day.date)}`,
      bandRight: longDay(day.date),
    },
    now,
    (p) => {
      p.day(day);
      for (const item of sheets) {
        p.newPage();
        p.sheet(item);
      }
    },
  );

interface Painter {
  sheet: (item: PdfSheet) => void;
  day: (day: ArchiveDay) => void;
  newPage: () => void;
}

function build(
  meta: { title: string; footer: string; bandRight: string },
  now: Date,
  paint: (p: Painter) => void,
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 50, bottom: 60, left: 48, right: 48 },
    bufferPages: true,
    info: { Title: safe(meta.title), Author: OFFER_COMPANY },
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

  // ---------- Helpers ----------

  const text = (
    value: string,
    x: number,
    y: number,
    o: {
      font?: string;
      size?: number;
      color?: string;
      width?: number;
      align?: 'left' | 'right' | 'center';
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
  const heightOf = (
    value: string,
    width: number,
    font = REGULAR,
    size = 10,
  ) => {
    doc.font(font).fontSize(size);
    return doc.heightOfString(safe(value), { width, lineGap: 1 });
  };
  const widthOf = (value: string, font = REGULAR, size = 10) => {
    doc.font(font).fontSize(size);
    return doc.widthOfString(safe(value));
  };
  const pill = (
    label: string,
    x: number,
    y: number,
    tone: Tone,
    size = 7.5,
  ) => {
    const w = widthOf(label, BOLD, size) + 12;
    doc.roundedRect(x, y, w, size + 8, (size + 8) / 2).fill(tone.soft);
    text(label, x + 6, y + 4.2, { font: BOLD, size, color: tone.fg });
    return w;
  };
  /**
   * One line with "→" drawn as a small arrow (the standard fonts have no
   * such glyph). Left or right aligned in [x, x + width].
   */
  const arrowText = (
    value: string,
    x: number,
    y: number,
    o: {
      font?: string;
      size?: number;
      color?: string;
      width: number;
      align?: 'left' | 'right';
    },
  ) => {
    const font = o.font ?? REGULAR;
    const size = o.size ?? 10;
    const color = o.color ?? C.ink;
    const parts = value.split('→');
    const aw = size * 0.9;
    const total =
      parts.reduce((sum, part) => sum + widthOf(part, font, size), 0) +
      aw * (parts.length - 1);
    let cx = o.align === 'right' ? x + o.width - total : x;
    parts.forEach((part, i) => {
      if (i > 0) {
        const my = y + size * 0.42;
        doc
          .moveTo(cx + aw * 0.12, my)
          .lineTo(cx + aw * 0.82, my)
          .moveTo(cx + aw * 0.55, my - size * 0.2)
          .lineTo(cx + aw * 0.82, my)
          .lineTo(cx + aw * 0.55, my + size * 0.2)
          .lineWidth(Math.max(0.7, size * 0.08))
          .lineCap('round')
          .lineJoin('round')
          .strokeColor(color)
          .stroke();
        cx += aw;
      }
      if (part) {
        text(part, cx, y, { font, size, color });
        cx += widthOf(part, font, size);
      }
    });
  };
  const ensure = (room: number) => {
    if (doc.y + room > bottom()) {
      doc.addPage();
      doc.y = doc.page.margins.top;
    }
  };
  const sectionTitle = (title: string, aside?: string, room = 60) => {
    ensure(room);
    doc.y += 16;
    const y = doc.y;
    doc.roundedRect(L, y + 1, 4, 13, 2).fill(C.accent);
    text(title, L + 12, y, { font: BOLD, size: 12, color: C.navy });
    if (aside) {
      text(aside, L, y + 2, {
        size: 8.5,
        color: C.muted,
        width: W,
        align: 'right',
      });
    }
    doc.y = y + 22;
  };
  /** A wrapped paragraph at doc.y. */
  const para = (
    value: string,
    o: {
      x?: number;
      width?: number;
      size?: number;
      color?: string;
      font?: string;
    } = {},
  ) => {
    const x = o.x ?? L;
    const width = o.width ?? R - x;
    const h = heightOf(value, width, o.font, o.size ?? 9.5);
    ensure(h + 4);
    const y = doc.y;
    text(value, x, y, {
      width,
      size: o.size ?? 9.5,
      color: o.color ?? C.ink,
      font: o.font,
    });
    doc.y = y + h + 4;
  };
  const box = (y: number, h: number, fill = C.surface) =>
    doc.roundedRect(L, y, W, h, 6).fill(fill);

  // ---------- Header band (first page) ----------

  const bandH = 78;
  doc.rect(0, 0, doc.page.width, bandH).fill(C.navy);
  doc.circle(L + 11, 39, 11).fill(C.accent);
  text('ACE Solar Energy', L + 30, 26, {
    font: BOLD,
    size: 16,
    color: C.white,
  });
  text('Raport nga terreni', L + 30, 45, { size: 9.5, color: C.navyMuted });
  text(meta.bandRight, L, 26, {
    font: BOLD,
    size: 11,
    color: C.white,
    width: W,
    align: 'right',
  });
  const [cy, cm, cd] = dayOf(now.toISOString()).split('-');
  text(`Krijuar më ${cd}.${cm}.${cy} ${time(now.toISOString())}`, L, 44, {
    size: 9,
    color: C.navyMuted,
    width: W,
    align: 'right',
  });
  doc.y = bandH + 24;

  // ---------- One report: the sheet of canvas p. 3 ----------

  /** "PUNA E RAPORTUAR" with a rule above, an aside on the right. */
  const capsTitle = (title: string, aside?: string, room = 50) => {
    ensure(room);
    doc.y += 12;
    doc
      .moveTo(L, doc.y)
      .lineTo(R, doc.y)
      .lineWidth(0.6)
      .strokeColor(C.line)
      .stroke();
    doc.y += 12;
    const y = doc.y;
    text(title.toUpperCase(), L, y, { font: BOLD, size: 7.5, color: C.muted });
    if (aside) {
      text(aside, L + 150, y, {
        size: 7.5,
        color: C.muted,
        width: W - 150,
        align: 'right',
      });
    }
    doc.y = y + 16;
  };
  /** A unit chip ("INV-07"); returns its width. */
  const chip = (label: string, x: number, y: number, tone: Tone) => {
    const w = widthOf(label, BOLD, 7.5) + 12;
    doc.roundedRect(x, y, w, 15, 4).fill(tone.soft);
    text(label, x + 6, y + 4, { font: BOLD, size: 7.5, color: tone.fg });
    return w;
  };
  /** The check icon of the panel: ✓, ! or ×. */
  const levelIcon = (level: AutoCheck['level'], x: number, y: number) => {
    const tone = LEVEL_TONE[level];
    doc.circle(x + 6, y + 6, 6).fill(tone.soft);
    if (level === 'ok') {
      doc
        .moveTo(x + 3.2, y + 6.2)
        .lineTo(x + 5.2, y + 8.2)
        .lineTo(x + 8.8, y + 4)
        .lineWidth(1.3)
        .lineCap('round')
        .lineJoin('round')
        .strokeColor(tone.fg)
        .stroke();
    } else if (level === 'warn') {
      text('!', x, y + 2, {
        font: BOLD,
        size: 8,
        color: tone.fg,
        width: 12,
        align: 'center',
      });
    } else {
      doc
        .moveTo(x + 4, y + 4)
        .lineTo(x + 8, y + 8)
        .moveTo(x + 8, y + 4)
        .lineTo(x + 4, y + 8)
        .lineWidth(1.3)
        .lineCap('round')
        .strokeColor(tone.fg)
        .stroke();
    }
  };
  /** "24 nën 2026, 17:06" */
  const stamp = (instant: string) => {
    const [y, m, d] = dayOf(instant).split('-');
    return `${Number(d)} ${MONTHS[Number(m) - 1]!.slice(0, 3)} ${y}, ${time(instant)}`;
  };
  const shortStamp = (instant: string) => {
    const [, m, d] = dayOf(instant).split('-');
    return `${Number(d)} ${MONTHS[Number(m) - 1]!.slice(0, 3)}, ${time(instant)}`;
  };

  const sheet = ({ sheet: s, photos }: PdfSheet) => {
    const r = s.report;
    const status = STATUS[s.statusLabel];
    const decided = r.status !== 'SENT';
    const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

    // ----- Heading
    let y = doc.y;
    text(`${r.projectTitle} · raport nga terreni · nr. ${s.reportNo}`, L, y, {
      size: 8.5,
      color: C.muted,
      width: W,
    });
    y += 14;
    text(`${r.phase.nr} ${r.phase.shortTitle}`, L, y, {
      font: BOLD,
      size: 19,
      color: C.navy,
      width: W,
    });
    y += heightOf(`${r.phase.nr} ${r.phase.shortTitle}`, W, BOLD, 19) + 6;
    const pw = pill(status.label, L, y, status.tone, 8);
    const who = [
      r.reviewedAt
        ? `${r.reviewedBy ? `${first(r.reviewedBy.fullName)} · ` : ''}${stamp(r.reviewedAt)}`
        : null,
      `dërgoi ${r.reporter.fullName} (${r.reporter.roleLabel})`,
    ]
      .filter(Boolean)
      .join(' · ');
    text(who, L + pw + 8, y + 3.5, {
      size: 8.5,
      color: C.muted,
      width: W - pw - 8,
    });
    y += 24;
    if (s.supersedes || s.supersededBy) {
      const line = s.supersedes
        ? `Ky raport korrigjon raportin nr. ${s.supersedes.reportNo}, që u kthye për korrigjim.`
        : `Ky raport u zëvendësua nga raporti nr. ${s.supersededBy!.reportNo}.`;
      doc.roundedRect(L, y, W, 22, 6).fill(C.primarySoft);
      text(line, L + 10, y + 7, {
        size: 8.5,
        color: C.primaryFg,
        width: W - 20,
      });
      y += 30;
    }

    // ----- Four cards
    const cardW = (W - 3 * 8) / 4;
    const progress = s.phaseProgress;
    const cards: [string, string, string, string?][] = [
      [
        'DITA E PUNËS',
        longDay(r.reportDate)
          .replace(/ \d{4}$/, '')
          .replace(/(\d+ \S{3})\S*$/, '$1'),
        r.reportDate.slice(0, 4),
      ],
      [
        'DËRGUAR',
        `${s.submittedTime} · ${s.onTime ? 'në kohë' : 'me vonesë'}`,
        `afati ditor ${s.deadline}`,
        s.onTime ? undefined : C.warningFg,
      ],
      [
        'EKIPI',
        s.crewCount !== null ? crew(s.crewCount) : '-',
        s.crewCount !== null ? 'në punë atë ditë' : 'pa shënuar',
      ],
      [
        'PROGRESI I FAZËS',
        progress
          ? s.isNoWork
            ? pct(progress.pctAfter)
            : `${pct(progress.pctBefore)} → ${pct(progress.pctAfter)}`
          : '-',
        progress
          ? s.isNoWork
            ? 'pa ndryshim · ditë pa punë'
            : progress.target !== null
              ? `${qty(progress.doneAfter)} nga ${qty(progress.target)}${progress.unitLabel ? ` ${progress.unitLabel}` : ''}`
              : 'pa objektiv sasie'
          : r.status === 'REJECTED'
            ? 'nuk hyri në fazë'
            : 'pa të dhëna',
      ],
    ];
    cards.forEach(([label, value, sub, color], i) => {
      const x = L + i * (cardW + 8);
      doc.roundedRect(x, y, cardW, 50, 7).fill(C.surface);
      text(label, x + 9, y + 8, {
        font: BOLD,
        size: 6.5,
        color: C.faint,
        width: cardW - 18,
      });
      arrowText(value, x + 9, y + 19, {
        font: BOLD,
        size: 10,
        color: color ?? C.ink,
        width: cardW - 18,
      });
      text(sub, x + 9, y + 34, {
        size: 7.5,
        color: C.muted,
        width: cardW - 18,
      });
    });
    doc.y = y + 60;

    // ----- Kontrolli automatik: a tinted head, the six in three columns
    if (s.checks && s.checks.length > 0 && !s.isNoWork) {
      const sorted = [...s.checks].sort(
        (a: AutoCheck, b: AutoCheck) =>
          LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
          CHECK_ORDER.indexOf(a.code) - CHECK_ORDER.indexOf(b.code),
      );
      const blocks = sorted.filter((c) => c.level === 'block').length;
      const warns = sorted.filter((c) => c.level === 'warn').length;
      const ok = sorted.length - blocks - warns;
      const n = (k: number) => `${k} ${k === 1 ? 'pikë' : 'pika'}`;
      const head = blocks
        ? decided
          ? `${blocks} ${blocks === 1 ? 'pikë ndalonte' : 'pika ndalonin'} miratimin`
          : `${blocks} ${blocks === 1 ? 'pikë ndalon' : 'pika ndalojnë'} miratimin`
        : warns
          ? decided
            ? `${n(warns)} për t'u parë në dërgim`
            : `${n(warns)} për t'u parë para miratimit`
          : sorted.length === 1
            ? 'Kontrolli në rregull'
            : `Të ${sorted.length} kontrollet në rregull`;
      const tone = blocks ? DANGER : warns ? WARNING : SUCCESS;
      const colW = (W - 24) / 3;
      const rows: AutoCheck[][] = [];
      for (let i = 0; i < sorted.length; i += 3)
        rows.push(sorted.slice(i, i + 3));
      const rowH = rows.map(
        (row) =>
          Math.max(
            ...row.map(
              (c) => 12 + heightOf(c.message, colW - 22, REGULAR, 7.5),
            ),
          ) + 10,
      );
      const panelH = 26 + rowH.reduce((a, b) => a + b, 0) + 4;
      ensure(panelH + 8);
      const py = doc.y;
      doc
        .roundedRect(L, py, W, panelH, 8)
        .lineWidth(0.8)
        .fillAndStroke(C.white, C.line);
      doc.save();
      doc.roundedRect(L, py, W, panelH, 8).clip();
      doc.rect(L, py, W, 24).fill(tone.soft);
      doc.restore();
      text(head, L + 12, py + 8, { font: BOLD, size: 9, color: tone.fg });
      text(
        `Kontrolli automatik · ${ok} nga ${sorted.length} në rregull`,
        L,
        py + 8.5,
        {
          size: 7.5,
          color: tone.fg,
          width: W - 12,
          align: 'right',
        },
      );
      let ry = py + 32;
      rows.forEach((row, ri) => {
        row.forEach((c, ci) => {
          const x = L + 12 + ci * colW;
          levelIcon(c.level, x, ry);
          text(CHECK_TITLE[c.code], x + 18, ry, {
            font: BOLD,
            size: 8.5,
            width: colW - 22,
          });
          text(c.message, x + 18, ry + 11, {
            size: 7.5,
            color: C.muted,
            width: colW - 22,
          });
        });
        ry += rowH[ri]!;
      });
      doc.y = py + panelH + 4;
    }

    // ----- Puna e raportuar
    if (s.isNoWork) {
      capsTitle('Puna e raportuar');
      const reason = s.noWorkReason
        ? NO_WORK_REASON_TEXT[s.noWorkReason]
        : 'pa arsye';
      ensure(30);
      const by = doc.y;
      doc.roundedRect(L, by, W, 26, 6).fill(C.primarySoft);
      text(`Ditë pa punë. ${reason}`, L + 12, by + 8.5, {
        font: BOLD,
        size: 9.5,
        color: C.primaryFg,
      });
      doc.y = by + 32;
    } else {
      capsTitle('Puna e raportuar', 'gri = më parë · blu = ky raport');
      const SLATE = '#A9B3C9';
      s.steps.forEach((st, i) => {
        const titleW = W - 90;
        const head = st.title;
        const nr = st.nr ? `${st.nr} ` : '';
        if (!st.inReport) {
          ensure(22);
          const ry = doc.y;
          text(`${nr}${head}`, L, ry, {
            size: 9.5,
            color: C.muted,
            width: titleW,
          });
          text(
            st.kind === 'check' && st.checkDone
              ? 'e kryer më parë'
              : 'nuk u raportua sot',
            L,
            ry + 1,
            {
              size: 7.5,
              color: C.faint,
              width: W,
              align: 'right',
            },
          );
          doc.y = ry + heightOf(`${nr}${head}`, titleW, REGULAR, 9.5) + 10;
          return;
        }
        const corrected = st.accepted !== null && st.accepted !== st.reported;
        const repeated = new Set(st.repeatedUnits);
        const hasBar =
          st.kind !== 'check' &&
          st.before !== null &&
          st.after !== null &&
          st.target;
        const h =
          heightOf(`${nr}${head}`, titleW, BOLD, 10) +
          (st.units.length ? 22 : 6) +
          (hasBar ? 18 : 0) +
          (corrected ? 30 : 0) +
          12;
        ensure(h);
        const ry = doc.y;
        if (i > 0)
          doc
            .moveTo(L, ry - 4)
            .lineTo(R, ry - 4)
            .lineWidth(0.5)
            .strokeColor(C.line)
            .stroke();
        // nr in blue, then the title
        doc.font(BOLD).fontSize(10).fillColor(C.primaryFg);
        doc.text(safe(nr), L, ry, {
          continued: true,
          width: titleW,
          lineGap: 1,
        });
        doc.fillColor(C.ink).text(safe(head), { width: titleW, lineGap: 1 });
        // the number on the right
        if (st.kind === 'check') {
          text(st.checkDone ? 'e kryer' : '-', L, ry, {
            font: BOLD,
            size: 10,
            color: C.successFg,
            width: W,
            align: 'right',
          });
        } else {
          const big = corrected ? st.accepted! : st.reported;
          text(`+${qty(big)}`, L, ry - 2, {
            font: BOLD,
            size: 16,
            color: C.navy,
            width: W,
            align: 'right',
          });
          text(
            corrected ? `raportuar ${qty(st.reported)}` : (st.unitWord ?? ''),
            L,
            ry + 17,
            {
              size: 7.5,
              color: corrected ? C.warningFg : C.muted,
              width: W,
              align: 'right',
            },
          );
        }
        let cy2 = ry + heightOf(`${nr}${head}`, titleW, BOLD, 10) + 4;
        if (st.units.length) {
          let cx = L;
          for (const u of st.units) {
            const rep = repeated.has(u);
            const w = chip(
              rep ? `${u} · i përsëritur` : u,
              cx,
              cy2,
              rep ? WARNING : SOFT,
            );
            cx += w + 5;
            if (cx > L + titleW - 40) break;
          }
          cy2 += 22;
        } else cy2 += 4;
        if (hasBar) {
          const barW = W - 80;
          const target = st.target!;
          const fx = (v: number) => Math.max(0, Math.min(1, v / target)) * barW;
          const before = st.before!;
          const after = st.after!;
          const reportedEnd = before + st.reported;
          doc.roundedRect(L, cy2 + 3, barW, 4, 2).fill(C.line);
          if (corrected && reportedEnd > after) {
            doc
              .rect(L + fx(after), cy2 + 3, fx(reportedEnd) - fx(after), 4)
              .fill(C.accent);
          }
          if (after > before)
            doc
              .rect(L + fx(before), cy2 + 3, fx(after) - fx(before), 4)
              .fill(C.navy);
          if (before > 0) doc.rect(L, cy2 + 3, fx(before), 4).fill(SLATE);
          arrowText(
            `${qty(before)} → ${qty(after)} nga ${qty(target)}`,
            L + barW,
            cy2,
            {
              font: BOLD,
              size: 8,
              color: C.ink,
              width: 80,
              align: 'right',
            },
          );
          cy2 += 16;
        }
        if (corrected) {
          const line = `Korrigjim: raportuar ${qty(st.reported)}, pranuar ${qty(st.accepted!)}.${st.correctionReason ? ` ${st.correctionReason}` : ''}`;
          const lh = heightOf(line, W - 20, REGULAR, 8.5);
          doc.roundedRect(L, cy2 + 2, W, lh + 12, 6).fill(C.warningSoft);
          text(line, L + 10, cy2 + 8, {
            size: 8.5,
            color: C.warningFg,
            width: W - 20,
          });
          cy2 += lh + 18;
        }
        doc.y = cy2 + 10;
      });
      if (s.steps.length === 0) para('Pa sasi.', { color: C.muted });
    }

    // ----- Ku u punua
    if (s.grid && s.grid.cells.length > 0 && !s.isNoWork) {
      const g = s.grid;
      capsTitle(`Ku u punua · ${g.cells.length} ${g.noun}`, undefined, 70);
      const gap = 5;
      const perRow = Math.min(13, Math.max(1, g.cells.length));
      const cw = Math.min(34, (W - gap * (perRow - 1)) / perRow);
      const ch = 22;
      const LOOK: Record<
        SheetUnitState,
        { fill: string; ink: string; stroke: string }
      > = {
        full: { fill: '#A9B3C9', ink: C.navy, stroke: '#A9B3C9' },
        partial: { fill: '#E3E9F6', ink: C.primaryFg, stroke: '#E3E9F6' },
        this: { fill: C.navy, ink: C.white, stroke: C.navy },
        none: { fill: C.white, ink: C.faint, stroke: C.line },
      };
      let gy = doc.y;
      g.cells.forEach((cell, i) => {
        const col = i % perRow;
        if (col === 0 && i > 0) gy += ch + gap;
        if (col === 0 && gy + ch > bottom()) {
          doc.addPage();
          gy = doc.page.margins.top;
        }
        const x = L + col * (cw + gap);
        const look = LOOK[cell.state];
        doc
          .roundedRect(x, gy, cw, ch, 5)
          .lineWidth(cell.flagged ? 1.6 : 0.6)
          .fillAndStroke(look.fill, cell.flagged ? C.accent : look.stroke);
        text(cell.short, x, gy + 7, {
          font: BOLD,
          size: 8,
          color: look.ink,
          width: cw,
          align: 'center',
        });
      });
      doc.y = gy + ch + 9;
      const legend: [string, SheetUnitState | 'flag'][] = [
        ['kryer më parë', 'full'],
        ['pjesërisht më parë', 'partial'],
        ['ky raport', 'this'],
        ["për t'u parë", 'flag'],
        ['pa filluar', 'none'],
      ];
      ensure(14);
      let lx = L;
      const ly = doc.y;
      for (const [label, state] of legend) {
        if (state === 'flag') {
          doc
            .roundedRect(lx, ly, 8, 8, 2)
            .lineWidth(1.4)
            .fillAndStroke(C.navy, C.accent);
        } else {
          doc
            .roundedRect(lx, ly, 8, 8, 2)
            .lineWidth(0.6)
            .fillAndStroke(LOOK[state].fill, LOOK[state].stroke);
        }
        text(label, lx + 12, ly, { size: 7.5, color: C.muted });
        lx += 12 + widthOf(label, REGULAR, 7.5) + 14;
      }
      doc.y = ly + 14;
      if (g.unplacedBefore > 0) {
        para(
          `${qty(g.unplacedBefore)} ${g.noun} të kryera më parë nga raporte pa vend të shënuar.`,
          {
            size: 8,
            color: C.muted,
          },
        );
      }
    }

    // ----- Fotot, four in a row
    if (!s.isNoWork || r.photos.length > 0) {
      const stepNr = new Map(
        s.steps.filter((st) => st.code).map((st) => [st.code, st.nr]),
      );
      capsTitle(
        `Fotot · ${r.photosUploaded}`,
        `kërkohen të paktën ${r.photosRequired}`,
        150,
      );
      if (r.photos.length === 0) {
        para('Pa foto.', { color: C.muted });
      } else {
        const cols = 4;
        const gap = 8;
        const pw2 = (W - gap * (cols - 1)) / cols;
        const ph = pw2 * 0.72;
        let rowY = doc.y;
        r.photos.forEach((photo, i) => {
          const col = i % cols;
          if (col === 0) {
            if (i > 0) rowY += ph + 30;
            if (rowY + ph + 30 > bottom()) {
              doc.addPage();
              rowY = doc.page.margins.top;
            }
          }
          const x = L + col * (pw2 + gap);
          const y0 = rowY;
          const bytes = photos.get(photo.id) ?? null;
          doc
            .roundedRect(x, y0, pw2, ph, 7)
            .lineWidth(0.6)
            .fillAndStroke(C.surface, C.line);
          if (drawableImage(bytes)) {
            try {
              doc.save();
              doc.roundedRect(x, y0, pw2, ph, 7).clip();
              doc.image(bytes!, x, y0, {
                cover: [pw2, ph],
                align: 'center',
                valign: 'center',
              });
              doc.restore();
            } catch {
              doc.restore();
              text('Foto nuk u lexua', x, y0 + ph / 2 - 4, {
                size: 7.5,
                color: C.faint,
                width: pw2,
                align: 'center',
              });
            }
          } else {
            text(
              photo.uploaded ? 'Formati nuk shfaqet në PDF' : 'Ende pa arritur',
              x,
              y0 + ph / 2 - 4,
              {
                size: 7.5,
                color: C.faint,
                width: pw2,
                align: 'center',
              },
            );
          }
          const nr = photo.stepCode ? stepNr.get(photo.stepCode) : null;
          if (nr || photo.unitLabel) {
            doc.font(BOLD).fontSize(8).fillColor(C.ink);
            doc.text(safe(nr ?? ''), x, y0 + ph + 4, {
              continued: Boolean(photo.unitLabel),
              width: pw2,
            });
            if (photo.unitLabel) {
              doc
                .font(REGULAR)
                .fillColor(C.muted)
                .text(safe(`${nr ? ' · ' : ''}${photo.unitLabel}`), {
                  width: pw2,
                });
            }
          } else {
            text(photo.caption ?? `foto ${i + 1}`, x, y0 + ph + 4, {
              size: 8,
              width: pw2,
            });
          }
          if (photo.takenAt) {
            text(shortStamp(photo.takenAt), x, y0 + ph + 15, {
              size: 7.5,
              color: C.faint,
              width: pw2,
            });
          }
        });
        doc.y = rowY + ph + 30;
      }
    }

    // ----- Shënimi nga terreni
    if (r.note || r.problemText) {
      capsTitle('Shënimi nga terreni');
      const level = s.problemLevel;
      const keepY = doc.y;
      const ty = doc.y - 18;
      if (level === 'blocking')
        pill(
          'Ndalon punën',
          R - widthOf('Ndalon punën', BOLD, 7.5) - 12,
          ty,
          DANGER,
        );
      else if (level === 'note') {
        const lab = 'Vërejtje · nuk ndalon punën';
        pill(lab, R - widthOf(lab, BOLD, 7.5) - 12, ty, WARNING);
      }
      doc.y = keepY;
      if (r.problemText) para(r.problemText, { size: 9.5 });
      if (r.note && r.note !== r.problemText) para(r.note, { size: 9.5 });
    }

    // ----- Rrjedha e raportit: three numbered steps
    capsTitle('Rrjedha e raportit', undefined, 60);
    const flowLabel = {
      sent: 'Dërguar nga terreni',
      opened: 'Hapur për shqyrtim',
      decided:
        r.status === 'APPROVED'
          ? 'Miratuar dhe ruajtur në Arkiv'
          : r.status === 'REJECTED'
            ? 'Kthyer për korrigjim'
            : 'Vendimi i inxhinierit',
    } as const;
    const fy = doc.y;
    const fw = W / 3;
    s.flow.forEach((step, i) => {
      const x = L + i * fw;
      const fill = !step.at
        ? null
        : step.key === 'decided'
          ? r.status === 'REJECTED'
            ? C.dangerFg
            : C.successFg
          : C.navy;
      if (fill) doc.circle(x + 8, fy + 8, 8).fill(fill);
      else
        doc
          .circle(x + 8, fy + 8, 7.5)
          .lineWidth(0.8)
          .fillAndStroke(C.white, C.lineStrong);
      text(String(i + 1), x, fy + 4.5, {
        font: BOLD,
        size: 8,
        color: fill ? C.white : C.faint,
        width: 16,
        align: 'center',
      });
      text(flowLabel[step.key], x + 22, fy, {
        font: BOLD,
        size: 9,
        width: fw - 26,
      });
      text(
        step.at
          ? [time(step.at), step.by].filter(Boolean).join(' · ')
          : step.key === 'decided'
            ? 'pret vendimin'
            : 'ende jo',
        x + 22,
        fy + 12,
        { size: 7.5, color: C.muted, width: fw - 26 },
      );
    });
    doc.y = fy + 32;

    // ----- The engineer's note, and the closed line
    if (r.reviewNote) {
      const line = `Shënimi i inxhinierit: ${r.reviewNote}${r.reviewedBy ? ` — ${first(r.reviewedBy.fullName)}` : ''}`;
      const lh = heightOf(line, W - 24, REGULAR, 9);
      ensure(lh + 20);
      const ny = doc.y;
      doc.roundedRect(L, ny, W, lh + 16, 8).fill(C.primarySoft);
      doc.font(BOLD).fontSize(9).fillColor(C.primaryFg);
      doc.text('Shënimi i inxhinierit: ', L + 12, ny + 8, {
        continued: true,
        width: W - 24,
        lineGap: 1,
      });
      doc
        .font(REGULAR)
        .fillColor(C.ink)
        .text(
          safe(
            `${r.reviewNote}${r.reviewedBy ? ` — ${first(r.reviewedBy.fullName)}` : ''}`,
          ),
          { width: W - 24, lineGap: 1 },
        );
      doc.y = ny + lh + 24;
    }
    if (decided) {
      ensure(14);
      text(
        'Raport i mbyllur. Ndryshimet bëhen vetëm me raport të ri.',
        L,
        doc.y,
        {
          size: 7.5,
          color: C.faint,
          width: W,
          align: 'right',
        },
      );
      doc.y += 14;
    }
  };

  // ---------- One day ----------

  const day = (d: ArchiveDay) => {
    const ty = doc.y;
    text('ARKIVI I RAPORTEVE', L, ty, {
      font: BOLD,
      size: 8.5,
      color: C.primaryFg,
    });
    text(longDay(d.date), L, ty + 14, {
      font: BOLD,
      size: 20,
      color: C.navy,
      width: W,
    });
    doc.y = ty + 48;
    const counters: [string, number][] = [
      ['Raporte', d.counters.reports],
      ['Projekte', d.counters.projects],
      ['Miratuar', d.counters.approved],
      ['Kthyer', d.counters.returned],
      ['Në pritje', d.counters.waiting],
      ['Pa raport', d.counters.missing],
    ];
    const cw = (W - 5 * 6) / 6;
    const y = doc.y;
    counters.forEach(([label, n], i) => {
      const x = L + i * (cw + 6);
      doc.roundedRect(x, y, cw, 42, 6).fill(C.surface);
      text(String(n), x + 8, y + 7, { font: BOLD, size: 14, color: C.navy });
      text(label, x + 8, y + 26, { size: 7.5, color: C.muted, width: cw - 12 });
    });
    doc.y = y + 50;

    const row = (a: ArchiveRow) => {
      const left = `${a.reportNo ? `nr. ${a.reportNo} · ` : ''}${a.phase.nr} ${a.phase.shortTitle}`;
      const body = a.isNoWork
        ? `Ditë pa punë${a.noWorkReason ? ` · ${NO_WORK_REASON_TEXT[a.noWorkReason]}` : ''}`
        : [a.lineLabels.join(' · '), `${a.photos} foto`]
            .filter(Boolean)
            .join(' · ');
      const extra = [
        a.correction,
        a.reviewNote
          ? `«${a.reviewNote}»${a.decidedBy ? ` - ${a.decidedBy}` : ''}`
          : null,
        a.late ? 'dërguar me vonesë' : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const bw = W - 140;
      const h =
        heightOf(left, bw, BOLD, 9) +
        heightOf(body, bw, REGULAR, 8.5) +
        (extra ? heightOf(extra, bw, REGULAR, 8) : 0) +
        14;
      ensure(h);
      const ry = doc.y;
      box(ry, h - 4);
      text(left, L + 10, ry + 6, { font: BOLD, size: 9, width: bw });
      let ty = ry + 6 + heightOf(left, bw, BOLD, 9);
      text(body, L + 10, ty, { size: 8.5, color: C.ink, width: bw });
      ty += heightOf(body, bw, REGULAR, 8.5);
      if (extra)
        text(extra, L + 10, ty, { size: 8, color: C.muted, width: bw });
      const st = STATUS[a.statusLabel];
      const sw = widthOf(st.label, BOLD, 7) + 12;
      pill(st.label, R - 10 - sw, ry + 6, st.tone, 7);
      text(time(a.submittedAt), R - 120, ry + 24, {
        size: 8,
        color: C.faint,
        width: 110,
        align: 'right',
      });
      doc.y = ry + h;
    };

    for (const p of d.projects) {
      sectionTitle(
        p.title,
        [
          p.capacityLabel,
          p.mountTypeLabel,
          `${p.reports.length} ${p.reports.length === 1 ? 'raport' : 'raporte'}`,
        ]
          .filter(Boolean)
          .join(' · '),
      );
      p.reports.forEach(row);
    }
    if (d.missing.length > 0) {
      sectionTitle('Pa raport pune këtë ditë', String(d.missing.length));
      for (const m of d.missing) {
        if (m.kind === 'pa_pune' && m.report) {
          ensure(14);
          const my = doc.y;
          text(m.title, L, my, { font: BOLD, size: 9.5 });
          doc.y = my + 14;
          row(m.report);
        } else {
          para(
            `${m.title} · ${m.beforeDeadline ? `afati ${d.deadline} ende pa kaluar` : 'nuk dërgoi raport'}${m.phases.length ? ` · fazat ${m.phases.join(', ')}` : ''}`,
            { color: C.muted },
          );
        }
      }
    }
    if (d.projects.length === 0 && d.missing.length === 0) {
      para('Asnjë raport këtë ditë.', { color: C.muted });
    }
  };

  paint({
    sheet,
    day,
    newPage: () => {
      doc.addPage();
      doc.y = doc.page.margins.top;
    },
  });

  // ---------- Footer on every page ----------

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
    text(`${OFFER_COMPANY} · ${meta.footer}`, L, fy, {
      size: 7.5,
      color: C.faint,
      width: W - 80,
    });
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
