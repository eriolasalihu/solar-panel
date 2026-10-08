import { RoofType } from '@prisma/client';
import { format } from 'date-fns';
import { sq } from 'date-fns/locale';
import PDFDocument from 'pdfkit';
import { decimalText, euroText, slug, wholeUp } from './engineer.format';
import { SolarCalcResult } from './solar-calc';

// The client's offer as a PDF (A4, standard fonts, the weekly report's
// look): built only from a saved calculation, so it always shows the
// numbers the server computed.

export const OFFER_COMPANY = 'ACE Solar Energy';
const VALID_DAYS = 30;

const INK = '#111827';
const MUTED = '#6B7280';
const ACCENT = '#B45309';
const RULE = '#E5E7EB';

const ROOF_LABELS: Record<RoofType, string> = {
  PITCHED_TILE: 'Pjerrët · tjegull',
  PITCHED_METAL: 'Pjerrët · llamarinë',
  FLAT: 'E sheshtë',
  GROUND: 'Tokë',
};

/** What the PDF needs from a SolarCalculation row. */
export interface OfferCalc {
  id: number;
  createdAt: Date;
  clientName: string;
  city: string;
  roofType: RoofType;
  result: SolarCalcResult;
}

/** "OF-2026-12" */
export const offerNumber = (c: Pick<OfferCalc, 'id' | 'createdAt'>) =>
  `OF-${format(c.createdAt, 'yyyy')}-${c.id}`;

/** "oferta-klienti-c-12.pdf" */
export const offerFileName = (c: Pick<OfferCalc, 'id' | 'clientName'>) =>
  `oferta-${slug(c.clientName)}-${c.id}.pdf`;

/**
 * The standard paragraph under the numbers. For now a fixed text; Claude
 * will write it per client later, from the same calculation.
 */
export function offerIntroText(calc: OfferCalc): string {
  const r = calc.result;
  return (
    `Sistemi prej ${decimalText(r.realKwp)} kWp është llogaritur sipas konsumit tuaj vjetor ` +
    `dhe prodhimit mesatar të energjisë diellore në ${calc.city}. ` +
    'Përdorim panele dhe invertor nga stoku ynë, të montuara nga ekipi ynë, ' +
    'dhe kujdesemi për aplikimin dhe kyçjen në rrjet te KEDS. ' +
    'Pas instalimit ju trajnojmë për përdorimin e sistemit dhe ' +
    'mbetemi pranë jush me kontrolle periodike gjatë garancisë.'
  );
}

/** Albanian date: "7 tetor 2026" (month names are lowercase). */
const sqDate = (d: Date) =>
  format(d, 'd MMMM yyyy', { locale: sq }).toLowerCase();

export async function buildOfferPdf(calc: OfferCalc): Promise<Buffer> {
  const r = calc.result;
  const number = offerNumber(calc);
  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    info: {
      Title: `Ofertë për ${calc.clientName} (${number})`,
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
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(13).fillColor(INK);
    doc.text(text, left);
    doc.moveDown(0.3).font('Helvetica').fontSize(10.5).fillColor(INK);
  };
  /** Label on the left, value on the right, one line. */
  const row = (label: string, value: string, bold = false) => {
    const y = doc.y;
    doc.font('Helvetica').fontSize(10.5).fillColor(MUTED);
    doc.text(label, left, y, { width: width * 0.6 });
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor(INK);
    doc.text(value, left + width * 0.6, y, {
      width: width * 0.4,
      align: 'right',
    });
    doc.y = Math.max(doc.y, y + 16);
  };

  // Header: the company, then who the offer is for.
  doc.font('Helvetica-Bold').fontSize(18).fillColor(ACCENT);
  doc.text(OFFER_COMPANY, left, 50);
  doc.font('Helvetica').fontSize(9.5).fillColor(MUTED);
  doc.text('Sisteme fotovoltaike · Kosovë');
  rule();

  doc.font('Helvetica-Bold').fontSize(20).fillColor(INK);
  doc.text(`Ofertë për ${calc.clientName}`, left);
  doc.font('Helvetica').fontSize(10.5).fillColor(MUTED);
  doc.text(`Nr. ${number} · ${sqDate(calc.createdAt)} · ${calc.city}`);

  heading('Sistemi i propozuar');
  row('Fuqia e sistemit', `${decimalText(r.realKwp)} kWp`, true);
  row('Panelet', `${r.panelCount} × ${r.panel.watts} W (${r.panel.name})`);
  row(
    'Invertori',
    r.inverter
      ? `${decimalText(r.inverter.kw)} kW (${r.inverter.name})`
      : 'Do të caktohet',
  );
  row('Çatia', ROOF_LABELS[calc.roofType]);
  row('Kablloja DC', `${decimalText(wholeUp(r.cableM), 0)} m`);

  heading('Çfarë fitoni');
  row(
    'Prodhimi vjetor',
    `rreth ${decimalText(Math.round(r.annualProductionKwh / 10) * 10, 0)} kWh`,
  );
  row('Mbulimi i konsumit', `${decimalText(Math.round(r.coveragePct), 0)} %`);
  row('Kursimi vjetor', `rreth ${euroText(r.annualSavingEur)}`);
  row(
    'Kthimi i investimit',
    r.paybackYears === null
      ? '—'
      : `rreth ${decimalText(r.paybackYears, 1)} vjet`,
  );

  heading('Çmimi');
  doc.font('Helvetica-Bold').fontSize(22).fillColor(INK);
  doc.text(euroText(r.offerPrice), left);
  doc.font('Helvetica').fontSize(10.5).fillColor(INK);
  doc.text('Çmimi përfshin materialin, punën dhe transportin.');
  doc.fillColor(ACCENT).text(`Oferta vlen ${VALID_DAYS} ditë.`);

  doc.moveDown(1).fillColor(INK).font('Helvetica').fontSize(10.5);
  doc.text(offerIntroText(calc), left, doc.y, {
    width,
    align: 'justify',
    lineGap: 2,
  });

  // Footer at the bottom of the (single) page.
  const bottom = doc.page.height - doc.page.margins.bottom - 24;
  doc
    .moveTo(left, bottom - 6)
    .lineTo(left + width, bottom - 6)
    .lineWidth(0.7)
    .strokeColor(RULE)
    .stroke();
  doc.font('Helvetica').fontSize(8.5).fillColor(MUTED);
  doc.text(
    `${OFFER_COMPANY} · ${number} · Vlerat e prodhimit janë mesatare vjetore dhe mund të ndryshojnë sipas motit.`,
    left,
    bottom,
    { width, align: 'center', lineBreak: true },
  );

  doc.end();
  return done;
}
