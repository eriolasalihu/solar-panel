import PDFDocument from 'pdfkit';
import { OFFER_COMPANY } from '../engineer/offer-pdf';
import { Q } from './shared/ofertat-exact';
import { fmtBpLimit, fmtDate, fmtEur, fmtNum } from './shared/ofertat-format';

// The client's offer (spec 8.9): a fixed template on the ACE letterhead.
// Built only from what the client may read: no cost, margin, profit, guard
// result, limit or internal note ever reaches this file (test 13.9).

const INK = '#111827';
const MUTED = '#6B7280';
const ACCENT = '#B45309';
const RULE = '#E5E7EB';

export interface OfferPdfInput {
  number: string;
  versionNo: number;
  /** ISO day the PDF is created. */
  date: string;
  /** ISO day the offer ends. */
  validUntil: string;
  clientName: string;
  siteName: string;
  /** "kulm me llamarinë trapezoidale" or "tokë". */
  siteKind: string;
  kwp: Q | null;
  panels: number;
  panelW: Q | null;
  inverters: number;
  inverterKw: Q | null;
  yieldMwh: Q | null;
  kwhKwp: Q | null;
  priceCents: number;
  vatBp: number;
  vatCents: number;
  totalCents: number;
  plan: { label: string; shareBp: number; trigger: string; cents: number }[];
  inclusions: string[];
  exclusions: string[];
  /** The version's conditions plus those of the owners' approvals. */
  conditions: string[];
  deliveryWeeks: number;
  deliveryNote: string | null;
  warrantyYears: number;
}

export const offerPdfName = (number: string, versionNo: number) =>
  `oferta-${number.toLowerCase()}-v${versionNo}.pdf`;

export async function buildOfferPdf(o: OfferPdfInput): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    // Readable streams: the text of a stored PDF can be checked (13.9).
    compress: false,
    info: {
      Title: `Ofertë ${o.number} · v${o.versionNo}`,
      Author: OFFER_COMPANY,
    },
  });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const rule = () => {
    const y = doc.y + 6;
    doc
      .moveTo(left, y)
      .lineTo(left + width, y)
      .lineWidth(0.7)
      .strokeColor(RULE)
      .stroke();
    doc.y = y + 10;
  };
  const heading = (text: string) => {
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(10).fillColor(MUTED);
    doc.text(text, left, doc.y, { characterSpacing: 0.6 });
    doc.moveDown(0.3).font('Helvetica').fontSize(10.5).fillColor(INK);
  };
  const row = (label: string, value: string, bold = false) => {
    const y = doc.y;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10.5);
    doc.fillColor(bold ? INK : MUTED);
    doc.text(label, left, y, { width: width * 0.68 });
    const h = doc.y - y;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor(INK);
    doc.text(value, left + width * 0.68, y, {
      width: width * 0.32,
      align: 'right',
    });
    doc.y = Math.max(doc.y, y + h, y + 16);
  };
  const bullet = (text: string) => {
    doc.font('Helvetica').fontSize(10.5).fillColor(INK);
    doc.text(`•  ${text}`, left + 4, doc.y, { width: width - 4 });
  };

  // Letterhead.
  doc.font('Helvetica-Bold').fontSize(18).fillColor(ACCENT);
  doc.text(OFFER_COMPANY, left, 50);
  doc.font('Helvetica').fontSize(9.5).fillColor(MUTED);
  doc.text('Sisteme fotovoltaike · Kosovë');
  rule();

  doc.font('Helvetica-Bold').fontSize(20).fillColor(INK);
  doc.text(`Ofertë ${o.number} · v${o.versionNo}`, left);
  doc.font('Helvetica').fontSize(10.5).fillColor(MUTED);
  doc.text(`${fmtDate(o.date)} · vlen deri më ${fmtDate(o.validUntil)}`);
  doc.moveDown(0.6).fillColor(INK);
  doc.text(`Për: ${o.clientName || '—'}`);
  doc.text(
    `Objekti: ${o.siteName || '—'}${o.siteKind ? `, ${o.siteKind}` : ''}`,
  );

  heading('SISTEMI');
  doc.font('Helvetica-Bold').fontSize(14).fillColor(INK);
  doc.text(`Sistem fotovoltaik ${o.kwp ? fmtNum(o.kwp, 2) : '—'} kWp`, left);
  doc.font('Helvetica').fontSize(10.5);
  const parts = [
    `${fmtNum(o.panels)} panele${o.panelW ? ` ${fmtNum(o.panelW, 0)} W` : ''}`,
    `${o.inverters} invertorë${o.inverterKw ? ` ${fmtNum(o.inverterKw, 0)} kW` : ''}`,
  ];
  if (o.yieldMwh) {
    parts.push(
      `prodhimi i pritur ${fmtNum(o.yieldMwh, 1)} MWh në vit${o.kwhKwp ? ` (${fmtNum(o.kwhKwp, 0)} kWh/kWp)` : ''}`,
    );
  }
  doc.text(parts.join(' · '), left, doc.y, { width });

  heading('ÇMIMI');
  row('Çmimi pa TVSH', fmtEur(o.priceCents, 2), true);
  row(`TVSH ${fmtBpLimit(o.vatBp)}`, fmtEur(o.vatCents, 2));
  row('Gjithsej', fmtEur(o.totalCents, 2), true);

  heading('PLANI I PAGESAVE');
  for (const s of o.plan) {
    row(
      `${s.label} · ${fmtBpLimit(s.shareBp)} · ${s.trigger}`,
      fmtEur(s.cents, 2),
    );
  }

  if (o.inclusions.length) {
    heading('ÇKA PËRFSHIHET');
    o.inclusions.forEach(bullet);
  }
  if (o.exclusions.length) {
    heading('ÇKA NUK PËRFSHIHET');
    o.exclusions.forEach(bullet);
  }
  if (o.conditions.length) {
    doc.moveDown(0.6);
    for (const c of o.conditions) {
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK);
      doc.text('Kusht: ', left, doc.y, { continued: true });
      doc.font('Helvetica').text(c, { width });
    }
  }

  heading('AFATI DHE GARANCIA');
  row(
    'Afati i realizimit',
    `${o.deliveryWeeks} javë${o.deliveryNote ? ` ${o.deliveryNote}` : ''}`,
  );
  row('Garancia e punimeve', `${o.warrantyYears} vjet`);
  row('Garancia e pajisjeve', 'sipas prodhuesit');

  // Footer on the last page.
  const bottom = doc.page.height - doc.page.margins.bottom - 24;
  if (doc.y < bottom - 12) {
    doc
      .moveTo(left, bottom - 6)
      .lineTo(left + width, bottom - 6)
      .lineWidth(0.7)
      .strokeColor(RULE)
      .stroke();
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED);
    doc.text(
      `${OFFER_COMPANY} · ${o.number} · v${o.versionNo} · Prodhimi i pritur është mesatare vjetore dhe ndryshon sipas motit.`,
      left,
      bottom,
      { width, align: 'center' },
    );
  }

  doc.end();
  return done;
}

/**
 * The words of a PDF built here (uncompressed, standard fonts): every hex
 * string of the text operators decoded as WinAnsi. For tests and checks.
 */
export function pdfText(pdf: Buffer): string {
  const raw = pdf.toString('latin1');
  // WinAnsi is Latin-1 here, but for the euro sign (0x80).
  const winAnsi = (b: Buffer) => b.toString('latin1').replace(/\x80/g, '€');
  const out: string[] = [];
  for (const m of raw.matchAll(/<([0-9a-fA-F]+)>/g)) {
    const hex = m[1];
    if (hex.length % 2) continue;
    out.push(winAnsi(Buffer.from(hex, 'hex')));
  }
  return out.join('');
}
