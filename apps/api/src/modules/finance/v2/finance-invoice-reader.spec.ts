import { readFileSync } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../../database/prisma.service';
import type { FinanceDocumentsService } from './finance-documents.service';
import { FinanceInvoiceReaderService } from './finance-invoice-reader.service';

// Spec 13.9: reading a PDF or a photo, on three synthetic files kept in
// test/fixtures/finance-reading (a Pro-Data invoice, a supplier bill, a phone
// photo of a bill). The model is stubbed here, so this runs everywhere; the
// live block at the bottom sends the same files to the real model when
// ANTHROPIC_API_KEY and FINANCE_LIVE_READ=1 are set.
// Every case also checks that reading never writes: the only Prisma calls
// allowed are the two lookups for the bill proposal.

const DIR = join(__dirname, '../../../../test/fixtures/finance-reading');
const FILES: Record<number, { name: string; mimeType: string }> = {
  1: { name: 'prodata-invoice.pdf', mimeType: 'application/pdf' },
  2: { name: 'supplier-bill.pdf', mimeType: 'application/pdf' },
  3: { name: 'bill-photo.jpg', mimeType: 'image/jpeg' },
  4: { name: 'prodata-invoice.pdf', mimeType: 'text/plain' },
};

const setup = (apiKey?: string) => {
  const writes: string[] = [];
  const write = (name: string) =>
    jest.fn(() => {
      writes.push(name);
      return Promise.resolve(null);
    });
  const prisma = {
    supplier: {
      findFirst: jest.fn((args: { where: Record<string, unknown> }) =>
        Promise.resolve(
          args.where.nui === '810556677'
            ? { id: 7, name: 'Lambda Kabllo Sh.p.k.' }
            : null,
        ),
      ),
      create: write('supplier.create'),
      update: write('supplier.update'),
    },
    financeBill: {
      findFirst: jest.fn(() =>
        Promise.resolve({ tag: 'STOCK', categoryId: 4, projectId: null }),
      ),
      create: write('financeBill.create'),
      update: write('financeBill.update'),
    },
    invoice: {
      create: write('invoice.create'),
      update: write('invoice.update'),
    },
    financeDocument: { update: write('financeDocument.update') },
    $transaction: write('$transaction'),
  };
  const documents = {
    bytes: jest.fn((id: number) =>
      Promise.resolve({
        data: readFileSync(join(DIR, FILES[id].name)),
        mimeType: FILES[id].mimeType,
      }),
    ),
  };
  const config = new ConfigService(apiKey ? { ANTHROPIC_API_KEY: apiKey } : {});
  const service = new FinanceInvoiceReaderService(
    config,
    documents as unknown as FinanceDocumentsService,
    prisma as unknown as PrismaService,
  );
  return { service, prisma, documents, writes };
};

/** A stub of the model: answers with `json`, or throws / stops when asked. */
const stubModel = (
  service: FinanceInvoiceReaderService,
  answer: unknown | Error | { stop: string },
) => {
  const create = jest.fn(
    (req: { messages: { content: { type: string }[] }[] }) => {
      if (answer instanceof Error) return Promise.reject(answer);
      if (answer && typeof answer === 'object' && 'stop' in answer)
        return Promise.resolve({ stop_reason: answer.stop, content: [] });
      void req;
      return Promise.resolve({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify(answer) }],
      });
    },
  );
  (service as unknown as { client: unknown }).client = {
    beta: { messages: { create } },
  };
  return create;
};

const INVOICE = {
  invoiceNumber: 'FSH-2026/0143',
  issueDate: '2026-11-12',
  dueDate: '2026-11-27',
  clientName: 'Eta Elektro Sh.p.k.',
  clientNui: '811234567',
  description: 'Servisimi i sistemit solar 50 kW dhe pastrimi i paneleve',
  netEur: 4000,
  vatPercent: 18,
  grossEur: 4720,
};

const BILL = {
  supplierName: 'Lambda Kabllo Sh.p.k.',
  supplierNui: '810556677',
  invoiceNumber: '2026-1187',
  issueDate: '2026-11-18',
  description: 'Kabllo solare dhe konektorë MC4',
  netEur: 5400,
  vatEur: 972,
  grossEur: 6372,
  iban: 'XK05 1501 0012 3456 7890',
  lines: [
    {
      description: 'Kabllo solare 6 mm²',
      qty: 10000,
      unit: 'm',
      unitPriceEur: 0.45,
      netEur: 4500,
    },
    {
      description: 'Konektorë MC4 (palë)',
      qty: 1000,
      unit: 'copë',
      unitPriceEur: 0.9,
      netEur: 900,
    },
  ],
};

const PHOTO = {
  supplierName: 'Transporti Besa',
  supplierNui: '811998877',
  invoiceNumber: 'TB-1402',
  issueDate: '2026-11-03',
  description: 'Transporti i paneleve Prishtinë–Gjakovë',
  netEur: 1200,
  vatEur: 216,
  grossEur: 1416,
  iban: null,
  lines: [
    {
      description: 'Transporti i paneleve Prishtinë–Gjakovë, 2 kamionë',
      qty: null,
      unit: null,
      unitPriceEur: null,
      netEur: 1200,
    },
  ],
};

describe('Reading a PDF or photo (spec 13.9)', () => {
  it('fills the "Faturë e re" form from the Pro-Data invoice PDF', async () => {
    const { service, writes } = setup('test-key');
    const create = stubModel(service, INVOICE);
    const r = await service.read(1);
    expect(create.mock.calls[0][0].messages[0].content[0].type).toBe(
      'document',
    );
    expect(r).toEqual({
      available: true,
      fields: {
        prodataNo: 'FSH-2026/0143',
        issuedOn: '2026-11-12',
        prodataDueOn: '2026-11-27',
        clientName: 'Eta Elektro Sh.p.k.',
        clientNui: '811234567',
        description: 'Servisimi i sistemit solar 50 kW dhe pastrimi i paneleve',
        netCents: 400_000,
        vatBp: 1800,
        grossCents: 472_000,
      },
    });
    expect(writes).toEqual([]);
  });

  it('reads the supplier bill PDF with its lines and proposes the known supplier', async () => {
    const { service, writes } = setup('test-key');
    stubModel(service, BILL);
    const r = await service.readBill(2);
    expect(r.available).toBe(true);
    expect(r.fields).toEqual({
      supplierName: 'Lambda Kabllo Sh.p.k.',
      supplierNui: '810556677',
      supplierNo: '2026-1187',
      issuedOn: '2026-11-18',
      netCents: 540_000,
      vatCents: 97_200,
      grossCents: 637_200,
      iban: 'XK051501001234567890',
      description: 'Kabllo solare dhe konektorë MC4',
    });
    expect(r.lines).toEqual([
      {
        description: 'Kabllo solare 6 mm²',
        qty: 10000,
        unit: 'm',
        unitPriceCents: 45,
        netCents: 450_000,
      },
      {
        description: 'Konektorë MC4 (palë)',
        qty: 1000,
        unit: 'copë',
        unitPriceCents: 90,
        netCents: 90_000,
      },
    ]);
    expect(r.proposal).toEqual({
      supplier: { id: 7, name: 'Lambda Kabllo Sh.p.k.' },
      newSupplier: null,
      tag: 'STOCK',
      categoryId: 4,
      projectId: null,
    });
    expect(writes).toEqual([]);
  });

  it('reads the photo of a bill as an image and proposes a new supplier', async () => {
    const { service, writes } = setup('test-key');
    const create = stubModel(service, PHOTO);
    const r = await service.readBill(3);
    expect(create.mock.calls[0][0].messages[0].content[0].type).toBe('image');
    expect(r.fields).toMatchObject({
      supplierNo: 'TB-1402',
      grossCents: 141_600,
      issuedOn: '2026-11-03',
    });
    expect(r.fields.iban).toBeUndefined();
    expect(r.proposal).toMatchObject({
      supplier: null,
      newSupplier: 'Transporti Besa',
    });
    expect(writes).toEqual([]);
  });

  it('drops what it cannot trust: a bad date, a negative amount, an odd VAT', async () => {
    const { service } = setup('test-key');
    stubModel(service, {
      ...INVOICE,
      issueDate: '12.11.2026',
      grossEur: -5,
      vatPercent: 180,
    });
    const r = await service.read(1);
    expect(r.available).toBe(true);
    expect(r.fields.issuedOn).toBeUndefined();
    expect(r.fields.grossCents).toBeUndefined();
    expect(r.fields.vatBp).toBeUndefined();
    expect(r.fields.prodataNo).toBe('FSH-2026/0143');
  });

  it.each([
    ['the model fails', new Error('overloaded')],
    ['the model stops early', { stop: 'max_tokens' }],
    ['the model refuses', { stop: 'refusal' }],
  ])('"kontrollo" when %s: empty form, nothing saved', async (_, answer) => {
    const { service, writes } = setup('test-key');
    stubModel(service, answer);
    expect(await service.read(1)).toEqual({ available: false, fields: {} });
    expect(await service.readBill(2)).toEqual({
      available: false,
      fields: {},
      lines: [],
      proposal: null,
    });
    expect(writes).toEqual([]);
  });

  it('"kontrollo" without ANTHROPIC_API_KEY: the file is still checked, nothing is sent', async () => {
    const { service, documents, writes } = setup();
    expect(await service.read(1)).toEqual({ available: false, fields: {} });
    expect(await service.readBill(3)).toEqual({
      available: false,
      fields: {},
      lines: [],
      proposal: null,
    });
    expect(documents.bytes).toHaveBeenCalledTimes(2);
    expect(writes).toEqual([]);
  });

  it('"kontrollo" for a file type the model cannot read', async () => {
    const { service } = setup('test-key');
    const create = stubModel(service, INVOICE);
    expect(await service.read(4)).toEqual({ available: false, fields: {} });
    expect(create).not.toHaveBeenCalled();
  });
});

// The same three files against the real model. Opt-in: it costs a few cents.
const live =
  process.env.ANTHROPIC_API_KEY && process.env.FINANCE_LIVE_READ === '1'
    ? describe
    : describe.skip;

live('Reading with the real model (FINANCE_LIVE_READ=1)', () => {
  jest.setTimeout(120_000);
  const key = () => process.env.ANTHROPIC_API_KEY as string;

  it('the Pro-Data invoice', async () => {
    const { service, writes } = setup(key());
    const r = await service.read(1);
    expect(r.available).toBe(true);
    expect(r.fields).toMatchObject({
      prodataNo: 'FSH-2026/0143',
      issuedOn: '2026-11-12',
      netCents: 400_000,
      vatBp: 1800,
      grossCents: 472_000,
      clientNui: '811234567',
    });
    expect(writes).toEqual([]);
  });

  it('the supplier bill', async () => {
    const { service } = setup(key());
    const r = await service.readBill(2);
    expect(r.fields).toMatchObject({
      supplierNo: '2026-1187',
      netCents: 540_000,
      vatCents: 97_200,
      grossCents: 637_200,
    });
    expect(r.lines.map((l) => [l.qty, l.unitPriceCents])).toEqual([
      [10000, 45],
      [1000, 90],
    ]);
  });

  it('the photo of a bill', async () => {
    const { service } = setup(key());
    const r = await service.readBill(3);
    expect(r.fields).toMatchObject({
      supplierNo: 'TB-1402',
      grossCents: 141_600,
    });
  });
});
