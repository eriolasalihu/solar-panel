import { readFileSync } from 'fs';
import { join } from 'path';
import { checkLoanPlan } from '../engine';
import { DEFAULT_BANK_HEADERS, parseBankRows } from './bank-excel';
import { learnFrom, LinkContext, linkBankLines } from './bank-linking';
import { normalizeText, parseAmountCents, parseDate, Row } from './cells';
import { parseLoanRows } from './loan-plan';

// Spec 13.5: no real Pro-Data file yet, so the sheet is generated from the
// column table in 7.2 (Erza's screenshot). Column order is shuffled on
// purpose: the parser must find columns by name.
const HEADER = [
  'Lokacioni',
  'ID',
  'Data_Val',
  'Lloji i transaksionit',
  'Kontoja',
  'Emertimi Kontoja',
  'SUBJEKTI',
  'Punëtori',
  'Përshkrimi',
  'Referenca',
  'Hyrje',
  'Dalje',
];

const line = (o: {
  id: string;
  date: string | number | Date;
  code?: string;
  name?: string;
  subject?: string;
  employee?: string;
  text?: string;
  ref?: string;
  in?: string | number;
  out?: string | number;
}): Row => [
  'Prishtinë',
  o.id,
  o.date,
  'Bankë',
  o.code ?? '',
  o.name ?? '',
  o.subject ?? '',
  o.employee ?? '',
  o.text ?? '',
  o.ref ?? '',
  o.in ?? '',
  o.out ?? '',
];

const SHEET: Row[] = [
  ['ACE Solar SH.P.K. · Regjistrimi i ekstraktit'],
  [],
  HEADER,
  line({
    id: '501',
    date: '02.11.2026',
    code: '401',
    name: 'Furnitorët',
    subject: 'MONTIMI KAPPA SH.P.K.',
    out: '9.200,00',
  }),
  line({
    id: '502',
    date: '05.11.2026',
    code: '411',
    name: 'Blerësit',
    subject: 'ALFA INVEST',
    text: 'Pagesë fatura FSH-2026/0101',
    in: '1.000,00',
  }),
  line({
    id: '503',
    date: 46335,
    code: '411',
    name: 'Blerësit',
    subject: 'Alfa Invest',
    in: 2500,
  }),
  line({
    id: '504',
    date: '2026-11-12',
    code: '665',
    name: 'Shpenzime bankare',
    out: '35,00',
  }),
  line({
    id: '505',
    date: '13/11/2026',
    code: '444',
    name: 'ATK',
    out: '1.572,00',
  }),
  line({
    id: '506',
    date: '15.11.2026',
    code: '161',
    name: 'Kredia RBKO',
    subject: 'RBKO Kredia',
    out: '5.926,22',
  }),
  line({
    id: '507',
    date: '16.11.2026',
    code: '411',
    name: 'Blerësit',
    subject: 'Zeta Re SH.P.K.',
    in: '700,00',
  }),
  line({
    id: '508',
    date: '18.11.2026',
    code: '401',
    name: 'Furnitorët',
    subject: 'Omega PV Co',
    out: '3.000,00',
  }),
  line({
    id: '509',
    date: '19.11.2026',
    code: '',
    name: '',
    subject: '',
    text: '???',
    out: '12,00',
  }),
  ['', '', '', '', '', '', '', '', '', 'Gjithsej', '4.200,00', '19.745,22'],
];

const CTX: LinkContext = {
  existingIds: new Set(),
  partners: [
    { id: 1, kind: 'client', prodataName: 'Alfa Invest' },
    { id: 2, kind: 'supplier', prodataName: 'Montimi Kappa SH.P.K.' },
  ],
  loans: [{ id: 9, names: ['RBKO Kredia'], accountCodes: [] }],
  learned: [],
  plainAccountPrefixes: ['44', '66', '42'],
  openInvoices: [
    {
      id: 100,
      partnerId: 1,
      prodataNo: 'FSH-2026/0090',
      issuedOn: '2026-09-01',
      leftCents: 150_000,
    },
    {
      id: 101,
      partnerId: 1,
      prodataNo: 'FSH-2026/0101',
      issuedOn: '2026-10-01',
      leftCents: 100_000,
    },
    {
      id: 102,
      partnerId: 1,
      prodataNo: 'FSH-2026/0110',
      issuedOn: '2026-10-20',
      leftCents: 300_000,
    },
  ],
};

describe('Financa imports', () => {
  describe('cells', () => {
    it.each([
      ['1.234,56', 123456],
      ['1,234.56', 123456],
      ['1234,5', 123450],
      ['€ 1 234,56', 123456],
      ['-35.00', -3500],
      ['(35,00)', -3500],
      ['1.234.567', 123456700],
      ['', 0],
      [12.34, 1234],
      ['abc', null],
    ])('amount %p → %p', (v, c) => expect(parseAmountCents(v)).toBe(c));

    it.each([
      ['20.11.2026', '2026-11-20'],
      ['20/11/26', '2026-11-20'],
      ['2026-11-20', '2026-11-20'],
      [46346, '2026-11-20'],
      [new Date(Date.UTC(2026, 10, 20)), '2026-11-20'],
      ['31.02.2026', null],
      ['nesër', null],
    ])('date %p → %p', (v, d) => expect(parseDate(v)).toBe(d));

    it('headers are case and accent insensitive', () => {
      expect(normalizeText('Emërtimi_Kontoja ')).toBe('emertimi kontoja');
    });
  });

  describe('bank Excel', () => {
    const parsed = parseBankRows(SHEET);

    it('finds the header row and the columns by name', () => {
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      expect(parsed.headerRow).toBe(2);
      expect(parsed.missingOptional).toEqual([]);
      expect(parsed.lines).toHaveLength(9);
      expect(parsed.lines[2]).toMatchObject({
        prodataId: '503',
        valueOn: '2026-11-09',
        inCents: 250_000,
      });
      expect([parsed.fromOn, parsed.toOn]).toEqual([
        '2026-11-02',
        '2026-11-19',
      ]);
      // the totals row has no ID
      expect(parsed.problems).toEqual([{ rowNo: 13, kind: 'no_id' }]);
    });

    it('refuses a file without the needed columns', () => {
      expect(
        parseBankRows([
          ['Data', 'Shuma'],
          ['1.1.2026', '5'],
        ]),
      ).toEqual({
        ok: false,
        reason: 'no_header',
        missing: ['prodataId', 'valueOn', 'in', 'out'],
      });
    });

    it('a renamed column is fixed through the header setting', () => {
      const renamed = SHEET.map((r, i) =>
        i === 2 ? r.map((c) => (c === 'Hyrje' ? 'Arkëtim' : c)) : r,
      );
      expect(parseBankRows(renamed).ok).toBe(false);
      const fixed = parseBankRows(renamed, {
        ...DEFAULT_BANK_HEADERS,
        in: ['Arkëtim'],
      });
      expect(fixed.ok).toBe(true);
    });
  });

  describe('linking', () => {
    const parsed = parseBankRows(SHEET);
    if (!parsed.ok) throw new Error('parse failed');
    const proposal = linkBankLines(parsed.lines, CTX);
    const byId = (id: string) =>
      proposal.lines.find((l) => l.line.prodataId === id)!;

    it('by subject: supplier payment', () => {
      expect(byId('501').link).toEqual({
        kind: 'supplier_payment',
        partnerId: 2,
      });
    });

    it('by invoice number in the text', () => {
      expect(byId('502').link).toMatchObject({
        kind: 'receipt',
        how: 'number_in_text',
        allocations: [{ invoiceId: 101, cents: 100_000 }],
        unallocatedCents: 0,
      });
    });

    it('an over-payment flows to the next invoice, oldest first', () => {
      // €2,500: invoice 101 is already paid by 502, so oldest (100) then 102
      expect(byId('503').link).toMatchObject({
        kind: 'receipt',
        how: 'oldest',
        allocations: [
          { invoiceId: 100, cents: 150_000 },
          { invoiceId: 102, cents: 100_000 },
        ],
      });
    });

    it('known accounts stay plain lines; the loan is found', () => {
      expect(byId('504')).toMatchObject({
        link: { kind: 'plain' },
        state: 'auto',
      });
      expect(byId('505')).toMatchObject({
        link: { kind: 'plain' },
        state: 'auto',
      });
      expect(byId('506').link).toEqual({ kind: 'loan', loanId: 9 });
    });

    it('an unknown subject stays unlinked and is proposed as a new partner', () => {
      expect(byId('507')).toMatchObject({
        state: 'unlinked',
        link: { reason: 'unknown_subject' },
      });
      expect(byId('509')).toMatchObject({
        state: 'unlinked',
        link: { reason: 'no_subject' },
      });
      expect(proposal.newPartners).toEqual([
        { name: 'Zeta Re SH.P.K.', direction: 'in' },
        { name: 'Omega PV Co', direction: 'out' },
      ]);
      expect([proposal.linked, proposal.unlinked]).toEqual([6, 3]);
    });

    it('an overlapping re-import adds nothing twice', () => {
      const again = linkBankLines(parsed.lines, {
        ...CTX,
        existingIds: new Set(parsed.lines.slice(0, 5).map((l) => l.prodataId)),
      });
      expect(again.skipped).toHaveLength(5);
      expect(again.lines).toHaveLength(4);
    });

    it('a learned link is applied on the next import', () => {
      const omega = byId('508').line;
      const next = linkBankLines([omega], {
        ...CTX,
        learned: [
          learnFrom(omega, {
            kind: 'partner',
            partnerKind: 'supplier',
            partnerId: 7,
          }),
        ],
      });
      expect(next.lines[0]).toMatchObject({
        state: 'auto',
        via: 'learned',
        link: { kind: 'supplier_payment', partnerId: 7 },
      });
    });

    it('a receipt with no open invoice is "arkëtim pa faturë"', () => {
      const r = linkBankLines([byId('502').line], { ...CTX, openInvoices: [] });
      expect(r.lines[0].link).toMatchObject({
        kind: 'receipt',
        how: 'none_open',
        unallocatedCents: 100_000,
      });
    });
  });

  describe('loan plan Excel', () => {
    it('parses the fixture plan by header and it validates', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const fx: any = JSON.parse(
        readFileSync(
          join(__dirname, '../../../../../../../docs/financa/fixtures.json'),
          'utf8',
        ),
      );
      const eur = (c: number) => (c / 100).toFixed(2).replace('.', ',');
      const rows: Row[] = [
        ['Plani i amortizimit'],
        ['Nr.', 'Data e pagesës', 'Kësti', 'Interesi', 'Kryegjëja', 'Mbetja'],
        ...fx.loan.schedule.map((l) => [
          l.no,
          l.due_on.split('-').reverse().join('.'),
          eur(l.payment_cents),
          eur(l.interest_cents),
          eur(l.principal_cents),
          eur(l.balance_cents),
        ]),
        ['', 'Gjithsej', '355.573,05', '', '', ''],
      ];
      const parsed = parseLoanRows(rows);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      expect(parsed.rows).toHaveLength(60);
      expect(parsed.badRows).toEqual([]);
      expect(
        checkLoanPlan(fx.loan.principal_cents, fx.loan.months, parsed.rows),
      ).toEqual([]);
    });
  });
});
