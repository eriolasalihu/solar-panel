import { buildOfferPdf, OfferPdfInput, pdfText } from './ofertat-pdf';
import { Q } from './shared/ofertat-exact';

const input: OfferPdfInput = {
  number: 'OF-2026-031',
  versionNo: 2,
  date: '2026-11-24',
  validUntil: '2026-12-24',
  clientName: 'Klienti Shembull',
  siteName: 'Depo Lipjan',
  siteKind: 'kulm me llamarinë trapezoidale',
  kwp: Q.of('605.52'),
  panels: 1044,
  panelW: Q.of(580),
  inverters: 5,
  inverterKw: Q.of(100),
  yieldMwh: Q.of('781.1'),
  kwhKwp: Q.of(1290),
  priceCents: 31_800_000,
  vatBp: 1800,
  vatCents: 5_724_000,
  totalCents: 37_524_000,
  plan: [
    {
      label: 'Kësti 1, avans',
      shareBp: 1500,
      trigger: 'para fillimit',
      cents: 4_770_000,
    },
    {
      label: 'Kësti 2',
      shareBp: 5500,
      trigger: 'kur materiali arrin në objekt',
      cents: 17_490_000,
    },
    {
      label: 'Kësti 3',
      shareBp: 3000,
      trigger: 'pas përfundimit dhe dorëzimit',
      cents: 9_540_000,
    },
  ],
  inclusions: ['Panele, invertorë dhe konstruksion'],
  exclusions: ['Përforcimi i kulmit, nëse e kërkon raporti statik'],
  conditions: ['çmimi vlen nëse raporti statik e konfirmon mbajtjen e kulmit.'],
  deliveryWeeks: 10,
  deliveryNote: 'nga avansi',
  warrantyYears: 2,
};

describe('the offer PDF (8.9)', () => {
  it('prints what the client reads, with ë and ç', async () => {
    const pdf = await buildOfferPdf(input);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    const text = pdfText(pdf);
    for (const want of [
      'OF-2026-031',
      'Depo Lipjan',
      '605.52 kWp',
      '€318,000.00',
      '€375,240.00',
      'PLANI I PAGESAVE',
      'ÇKA PËRFSHIHET',
      'ÇKA NUK PËRFSHIHET',
      'Kusht:',
      'kur materiali arrin në objekt',
    ]) {
      expect(text.replace(/\s+/g, ' ')).toContain(want);
    }
  });
});
