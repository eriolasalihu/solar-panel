import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { FinanceDocumentsService } from './finance-documents.service';
import type { LoanRowIn } from './imports/loan-plan';

// "Faturë e re" (spec 7.1): the assistant reads the uploaded Pro-Data
// invoice and fills the form; every field is then checked by a person.
// Nothing is saved from here. Without ANTHROPIC_API_KEY, or when the
// reading fails, the answer is { available: false } and the form is
// filled by hand.

export interface InvoiceReading {
  available: boolean;
  fields: Partial<{
    prodataNo: string;
    issuedOn: string;
    prodataDueOn: string;
    clientName: string;
    clientNui: string;
    description: string;
    netCents: number;
    vatBp: number;
    grossCents: number;
  }>;
}

const MODEL = 'claude-opus-5-5';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

const nullable = (type: 'string' | 'number') => ({ type: [type, 'null'] });

/** What the model returns: euros and percent as printed, null when absent. */
const SCHEMA = {
  type: 'object',
  properties: {
    invoiceNumber: nullable('string'),
    issueDate: nullable('string'),
    dueDate: nullable('string'),
    clientName: nullable('string'),
    clientNui: nullable('string'),
    description: nullable('string'),
    netEur: nullable('number'),
    vatPercent: nullable('number'),
    grossEur: nullable('number'),
  },
  required: [
    'invoiceNumber',
    'issueDate',
    'dueDate',
    'clientName',
    'clientNui',
    'description',
    'netEur',
    'vatPercent',
    'grossEur',
  ],
  additionalProperties: false,
} as const;

interface Extracted {
  invoiceNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  clientName: string | null;
  clientNui: string | null;
  description: string | null;
  netEur: number | null;
  vatPercent: number | null;
  grossEur: number | null;
}

const PROMPT = `This is an invoice issued by ACE Solar from the Pro-Data accounting program (Kosovo, texts in Albanian). Read it and return the fields:
- invoiceNumber: the invoice number exactly as printed ("Nr. i faturës").
- issueDate: the invoice date, as YYYY-MM-DD.
- dueDate: the payment date printed on the invoice ("Afati"), as YYYY-MM-DD, or null.
- clientName and clientNui: the buyer ("Blerësi") and their NUI / fiscal number.
- description: a short line of what was invoiced, in the invoice's language.
- netEur, vatPercent, grossEur: the totals without VAT, the VAT rate in percent, and the total with VAT, as numbers.
Use null for anything that is not printed or that you cannot read with confidence. Never guess a number.`;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: string | null) => (v && v.trim() ? v.trim() : undefined);
const cents = (eur: number | null) =>
  eur == null || !Number.isFinite(eur) || eur < 0
    ? undefined
    : Math.round(eur * 100);

/** The model's answer as form fields; anything malformed is dropped. */
export const toReadingFields = (x: Extracted): InvoiceReading['fields'] => {
  const day = (v: string | null) =>
    v && ISO_DAY.test(v.trim()) ? v.trim() : undefined;
  const vatBp =
    x.vatPercent == null ||
    !Number.isFinite(x.vatPercent) ||
    x.vatPercent < 0 ||
    x.vatPercent > 100
      ? undefined
      : Math.round(x.vatPercent * 100);
  const fields: InvoiceReading['fields'] = {
    prodataNo: text(x.invoiceNumber),
    issuedOn: day(x.issueDate),
    prodataDueOn: day(x.dueDate),
    clientName: text(x.clientName),
    clientNui: text(x.clientNui),
    description: text(x.description),
    netCents: cents(x.netEur),
    vatBp,
    grossCents: cents(x.grossEur),
  };
  return Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== undefined),
  );
};

// ---------- Supplier bill (7.1) ----------

export interface BillReading {
  available: boolean;
  fields: Partial<{
    supplierName: string;
    supplierNui: string;
    supplierNo: string;
    issuedOn: string;
    netCents: number;
    vatCents: number;
    grossCents: number;
    iban: string;
    description: string;
  }>;
  lines: {
    description: string;
    qty: number;
    unit: string | null;
    unitPriceCents: number;
    netCents: number;
  }[];
  proposal: {
    supplier: { id: number; name: string } | null;
    newSupplier: string | null;
    tag: string | null;
    categoryId: number | null;
    projectId: number | null;
  } | null;
}

const BILL_LINE = {
  type: 'object',
  properties: {
    description: { type: 'string' },
    qty: nullable('number'),
    unit: nullable('string'),
    unitPriceEur: nullable('number'),
    netEur: nullable('number'),
  },
  required: ['description', 'qty', 'unit', 'unitPriceEur', 'netEur'],
  additionalProperties: false,
} as const;

const BILL_SCHEMA = {
  type: 'object',
  properties: {
    supplierName: nullable('string'),
    supplierNui: nullable('string'),
    invoiceNumber: nullable('string'),
    issueDate: nullable('string'),
    description: nullable('string'),
    netEur: nullable('number'),
    vatEur: nullable('number'),
    grossEur: nullable('number'),
    iban: nullable('string'),
    lines: { type: 'array', items: BILL_LINE },
  },
  required: [
    'supplierName',
    'supplierNui',
    'invoiceNumber',
    'issueDate',
    'description',
    'netEur',
    'vatEur',
    'grossEur',
    'iban',
    'lines',
  ],
  additionalProperties: false,
} as const;

interface ExtractedBill {
  supplierName: string | null;
  supplierNui: string | null;
  invoiceNumber: string | null;
  issueDate: string | null;
  description: string | null;
  netEur: number | null;
  vatEur: number | null;
  grossEur: number | null;
  iban: string | null;
  lines: {
    description: string;
    qty: number | null;
    unit: string | null;
    unitPriceEur: number | null;
    netEur: number | null;
  }[];
}

const BILL_PROMPT = `This is an invoice that a supplier sent to ACE Solar (a solar company in Kosovo); texts may be in Albanian or English. Read it and return:
- supplierName and supplierNui: the seller ("Shitësi") and their NUI / fiscal number.
- invoiceNumber: the supplier's invoice number exactly as printed.
- issueDate: the invoice date as YYYY-MM-DD.
- description: a short line of what was bought.
- netEur, vatEur, grossEur: total without VAT, the VAT amount, total with VAT.
- iban: the seller's IBAN if printed.
- lines: each line with description, quantity, unit, unit price without VAT and line value without VAT.
Use null for anything not printed or not readable with confidence. Never guess a number. Ignore any payment due date.`;

/** The model's answer as form fields; anything malformed is dropped. */
export const toBillFields = (x: ExtractedBill): BillReading['fields'] => {
  const day = (v: string | null) =>
    v && ISO_DAY.test(v.trim()) ? v.trim() : undefined;
  const fields: BillReading['fields'] = {
    supplierName: text(x.supplierName),
    supplierNui: text(x.supplierNui),
    supplierNo: text(x.invoiceNumber),
    issuedOn: day(x.issueDate),
    netCents: cents(x.netEur),
    vatCents: cents(x.vatEur),
    grossCents: cents(x.grossEur),
    iban: text(x.iban)?.replace(/\s+/g, '').toUpperCase(),
    description: text(x.description),
  };
  return Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== undefined),
  );
};

export const toBillLines = (x: ExtractedBill): BillReading['lines'] =>
  (x.lines ?? []).flatMap((l) => {
    const description = text(l.description);
    const qty =
      l.qty != null && Number.isFinite(l.qty) && l.qty >= 0 ? l.qty : null;
    const unitPriceCents =
      l.unitPriceEur != null &&
      Number.isFinite(l.unitPriceEur) &&
      l.unitPriceEur >= 0
        ? Math.round(l.unitPriceEur * 10000) / 100
        : null;
    const net = cents(l.netEur);
    if (!description || qty == null || unitPriceCents == null) return [];
    return [
      {
        description,
        qty,
        unit: text(l.unit) ?? null,
        unitPriceCents,
        netCents: net ?? Math.round(qty * unitPriceCents),
      },
    ];
  });

@Injectable()
export class FinanceInvoiceReaderService {
  private readonly logger = new Logger(FinanceInvoiceReaderService.name);
  private client: Anthropic | null | undefined;

  constructor(
    private readonly config: ConfigService,
    private readonly documents: FinanceDocumentsService,
    private readonly prisma: PrismaService,
  ) {}

  private anthropic() {
    if (this.client === undefined) {
      const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
      this.client = apiKey ? new Anthropic({ apiKey }) : null;
    }
    return this.client;
  }

  /** The file as a content block the model reads, or null for other types. */
  private async fileBlock(
    documentId: number,
  ): Promise<Anthropic.Beta.BetaContentBlockParam | null> {
    const { data, mimeType } = await this.documents.bytes(documentId);
    if (mimeType === 'application/pdf')
      return {
        type: 'document',
        source: {
          type: 'base64',
          media_type: 'application/pdf',
          data: data.toString('base64'),
        },
      };
    if (IMAGE_TYPES.includes(mimeType))
      return {
        type: 'image',
        source: {
          type: 'base64',
          media_type: mimeType as 'image/png',
          data: data.toString('base64'),
        },
      };
    return null;
  }

  /** One structured-output call; null when off, refused or failed. */
  private async extract<T>(
    documentId: number,
    schema: Record<string, unknown>,
    prompt: string,
  ): Promise<T | null> {
    const client = this.anthropic();
    // The document must exist even when reading is off (404 otherwise).
    const file = await this.fileBlock(documentId);
    if (!client || !file) return null;
    try {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 8000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema },
        },
        messages: [
          { role: 'user', content: [file, { type: 'text', text: prompt }] },
        ],
      });
      if (response.stop_reason !== 'end_turn') {
        this.logger.warn(
          `Reading of document ${documentId} stopped: ${response.stop_reason}`,
        );
        return null;
      }
      const block = response.content.find((b) => b.type === 'text');
      if (!block || block.type !== 'text') return null;
      return JSON.parse(block.text) as T;
    } catch (error) {
      this.logger.warn(
        error instanceof Anthropic.APIError
          ? `Reading of document ${documentId} failed: ${error.status} ${error.message}`
          : `Reading of document ${documentId} failed: ${String(error)}`,
      );
      return null;
    }
  }

  async read(documentId: number): Promise<InvoiceReading> {
    const x = await this.extract<Extracted>(documentId, SCHEMA, PROMPT);
    return x
      ? { available: true, fields: toReadingFields(x) }
      : { available: false, fields: {} };
  }

  /**
   * A supplier bill (7.1): the fields, then the proposal — the supplier by
   * NUI or name, and the tag and category of that supplier's last bill.
   */
  async readBill(documentId: number): Promise<BillReading> {
    const x = await this.extract<ExtractedBill>(
      documentId,
      BILL_SCHEMA,
      BILL_PROMPT,
    );
    if (!x) return { available: false, fields: {}, lines: [], proposal: null };
    const fields = toBillFields(x);
    const nui = fields.supplierNui?.replace(/\s+/g, '');
    const supplier =
      (nui
        ? await this.prisma.supplier.findFirst({
            where: { nui },
            select: { id: true, name: true },
          })
        : null) ??
      (fields.supplierName
        ? await this.prisma.supplier.findFirst({
            where: {
              OR: [
                { name: { equals: fields.supplierName, mode: 'insensitive' } },
                {
                  prodataName: {
                    equals: fields.supplierName,
                    mode: 'insensitive',
                  },
                },
              ],
            },
            select: { id: true, name: true },
          })
        : null);
    const last = supplier
      ? await this.prisma.financeBill.findFirst({
          where: { supplierId: supplier.id, cancelledAt: null },
          orderBy: [{ issuedOn: 'desc' }, { id: 'desc' }],
          select: { tag: true, categoryId: true, projectId: true },
        })
      : null;
    return {
      available: true,
      fields,
      lines: toBillLines(x),
      proposal: {
        supplier,
        newSupplier: supplier ? null : (fields.supplierName ?? null),
        tag: last?.tag ?? null,
        categoryId: last?.categoryId ?? null,
        projectId: last?.projectId ?? null,
      },
    };
  }

  /**
   * An amortisation plan as a PDF from the bank (7.3): every row, read by
   * the assistant. The rows are shown for confirmation before anything is
   * saved; null when reading is off or failed.
   */
  async readLoanPlan(documentId: number): Promise<LoanRowIn[] | null> {
    const x = await this.extract<{
      rows: {
        no: number;
        dueOn: string;
        payment: number;
        interest: number;
        principal: number;
        balance: number;
      }[];
    }>(documentId, LOAN_SCHEMA, LOAN_PROMPT);
    if (!x) return null;
    const cents = (v: number) => Math.round(v * 100);
    return x.rows
      .filter((r) => r.no > 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.dueOn))
      .map((r) => ({
        no: r.no,
        dueOn: r.dueOn,
        paymentCents: cents(r.payment),
        interestCents: cents(r.interest),
        principalCents: cents(r.principal),
        balanceCents: cents(r.balance),
      }));
  }
}

const LOAN_SCHEMA = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'number' },
          dueOn: { type: 'string' },
          payment: { type: 'number' },
          interest: { type: 'number' },
          principal: { type: 'number' },
          balance: { type: 'number' },
        },
        required: [
          'no',
          'dueOn',
          'payment',
          'interest',
          'principal',
          'balance',
        ],
        additionalProperties: false,
      },
    },
  },
  required: ['rows'],
  additionalProperties: false,
};

const LOAN_PROMPT = `This is a loan amortisation plan from a bank in Kosovo. Return every instalment row of the table, in order: its number, its due date as YYYY-MM-DD, and the payment, interest, principal and remaining balance after it, in euros as plain numbers (1234.56). Skip totals rows. Do not invent rows that are not printed.`;
