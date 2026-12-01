// Financa v2 over the wire (apps/api/src/modules/finance/v2). Money is in
// integer cents, rates in basis points (1800 = 18%), days as "yyyy-MM-dd".

export type FinanceAction =
  | 'view'
  | 'writeContracts'
  | 'markReady'
  | 'faturo'
  | 'writeInvoices'
  | 'writeBills'
  | 'payOut'
  | 'decideContested'
  | 'planPayments'
  | 'importBank'
  | 'viewProjectMoney'
  | 'changeSettings'
  | 'seeSalaries';

export type FinanceStatus =
  | { enabled: false }
  | {
      enabled: true;
      roles: string[];
      can: Record<FinanceAction, boolean>;
    };

export type Ref = { id: number; name: string };
export type ProjectRef = { id: number; title: string; code?: string };

export type InstallmentStatus =
  'planifikuar' | 'gati' | 'per_faturim' | 'faturuar' | 'pjeserisht' | 'paguar';
export type InvoiceStatus = 'e_hapur' | 'pjeserisht' | 'e_paguar' | 'e_anuluar';
export type ContractType =
  'CLIENT' | 'SUPPLIER' | 'SUBCONTRACTOR' | 'SERVICE' | 'BANK' | 'INSURANCE';
export type ContractStatus = 'DRAFT' | 'ACTIVE' | 'FINISHED';
export type InstallmentSignal = 'SIGNING' | 'PHASE' | 'MANUAL';
export type DocumentType =
  | 'CLIENT_INVOICE'
  | 'BILL'
  | 'CREDIT_NOTE'
  | 'CONTRACT'
  | 'ANNEX'
  | 'BANK_STATEMENT'
  | 'KARTELA'
  | 'LOAN_PLAN'
  | 'DUD'
  | 'PAYMENT_PROOF'
  | 'OTHER';

export interface InvoiceMoney {
  status: InvoiceStatus;
  grossCents: number;
  receivedCents: number;
  leftCents: number;
}

export interface Installment {
  id: number;
  no: number;
  label: string;
  shareBp: number | null;
  signal: InstallmentSignal;
  phaseRef: string | null;
  expectedOn: string | null;
  readyAt: string | null;
  readySource: string | null;
  invoiceRequestedAt: string | null;
  invoices: (InvoiceMoney & {
    id: number;
    prodataNo: string | null;
    issuedOn: string | null;
  })[];
  amountGrossCents: number;
  invoicedGrossCents: number;
  receivedCents: number;
  status: InstallmentStatus;
  leftCents: number;
}

export interface Contract {
  id: number;
  type: ContractType;
  number: string;
  status: ContractStatus;
  partner: Ref | null;
  supplier: Ref | null;
  project: ProjectRef | null;
  netCents: number;
  vatBp: number;
  grossCents: number;
  netWithAnnexesCents: number;
  grossWithAnnexesCents: number;
  signedOn: string | null;
  endsOn: string | null;
  terms: string | null;
  annexes: {
    id: number;
    no: number;
    signedOn: string | null;
    netChangeCents: number;
    note: string | null;
  }[];
  installments: Installment[];
  invoicedCents: number;
  receivedCents: number;
  notInvoicedCents: number;
  paidInstallments: number;
  planOk: boolean;
  planProblems: string[];
}

export interface InstallmentPlanInput {
  id?: number;
  label: string;
  shareBp: number | null;
  amountGrossCents: number;
  signal: InstallmentSignal;
  phaseRef?: string | null;
  expectedOn?: string | null;
}

export interface ContractInput {
  type: ContractType;
  number?: string;
  projectId?: number | null;
  partnerId?: number | null;
  supplierId?: number | null;
  netCents: number;
  vatBp?: number;
  signedOn?: string | null;
  endsOn?: string | null;
  terms?: string | null;
  installments?: InstallmentPlanInput[];
}

export interface Receipt {
  id: number;
  paidOn: string | null;
  amountCents: number;
  source: 'MANUAL' | 'BANK_IMPORT';
  note: string | null;
}

export interface ClientInvoice extends InvoiceMoney {
  id: number;
  prodataNo: string | null;
  missingProdataNo: boolean;
  issuedOn: string | null;
  description: string | null;
  partner: Ref | null;
  project: (ProjectRef & { code: string }) | null;
  installment: {
    id: number;
    no: number;
    label: string;
    shareBp: number | null;
    contract: { id: number; number: string };
  } | null;
  expectedOn: string | null;
  netCents: number | null;
  vatCents: number | null;
  cancelledAt: string | null;
  cancelNote: string | null;
  payments: Receipt[];
}

export interface InvoiceInput {
  prodataNo: string;
  installmentId?: number | null;
  partnerId?: number | null;
  projectId?: number | null;
  issuedOn: string;
  description?: string | null;
  netCents: number;
  vatBp: number;
  grossCents: number;
  expectedOn?: string | null;
  prodataDueOn?: string | null;
  documentId?: number | null;
}

export interface SaveWarning {
  kind: 'over_installment' | 'over_contract' | 'totals' | 'lines';
  cents?: number;
}

export interface GridInstallment {
  id: number;
  no: number;
  label: string;
  shareBp: number | null;
  amountGrossCents: number;
  status: InstallmentStatus;
  expectedOn: string | null;
}

export interface Overview {
  today: string;
  cards: {
    bank: {
      cents: number;
      dataUntil: string | null;
      stale: boolean;
      unlinked: number;
    } | null;
    loan: {
      loanId: number;
      bank: string;
      dueOn: string;
      cents: number;
      leftCents: number;
    } | null;
    toCollect: { cents: number; invoices: number };
    supplierDebt: {
      cents: number;
      suppliers: number;
      contestedCents: number;
      advanceCents: number;
    } | null;
    readyToInvoice: { cents: number; withErzaCents: number };
  };
  grid: {
    rows: {
      contractId: number;
      contractNumber: string;
      project: ProjectRef | null;
      client: Ref | null;
      installments: GridInstallment[];
      contractCents: number;
      invoicedCents: number;
      collectedCents: number;
      leftCents: number;
      financedByAceCents: number | null;
    }[];
    otherSales: {
      invoicedCents: number;
      collectedCents: number;
      leftCents: number;
    };
    totals: {
      contractCents: number;
      invoicedCents: number;
      collectedCents: number;
      leftCents: number;
      financedByAceCents: number;
    };
  };
  decisions: (
    | {
        kind: 'faturo';
        installmentId: number;
        contractId: number;
        label: string;
        project: ProjectRef | null;
        amountCents: number;
        readyAt: string | null;
        readySource: string | null;
      }
    | {
        kind: 'contested_bill';
        billId: number;
        supplierNo: string;
        supplier: Ref | null;
        amountCents: number;
        differenceCents: number;
        since: string;
      }
  )[];
  deadlines: {
    kind: 'expected' | 'contract_ends' | 'loan' | 'tax';
    on: string;
    title: string;
    amountCents: number | null;
  }[];
}

export interface InvoicesSummary {
  year: number;
  cards: {
    invoicedCents: number;
    collectedCents: number;
    toCollectCents: number;
    openInvoices: number;
    notInvoicedCents: number;
    notInvoicedInstallments: number;
  };
  months: { month: string; invoicedCents: number; collectedCents: number }[];
  waiting: Record<'0_30' | '31_60' | '61_90' | 'over_90', number>;
  banner: {
    installmentId: number;
    contractId: number;
    status: 'gati' | 'per_faturim';
    label: string;
    project: ProjectRef | null;
    client: Ref | null;
    amountCents: number;
    invoiceRequestedAt: string | null;
  }[];
}

/** One Sot item: a këst sent to Erza, or a project without its contract. */
export interface SotTask {
  key: string;
  kind: 'faturo' | 'contract';
  installmentId: number | null;
  contractId: number | null;
  projectId: number | null;
  title: string;
  amountCents: number | null;
  since: string | null;
  link: string;
}

/** Decision 5: a project that needs a client contract and has none. */
export interface ProjectWithoutContract {
  projectId: number;
  title: string;
  code: string | null;
  stage: string;
  partnerId: number;
  partnerName: string;
  contractTickedAt: string | null;
}

export interface ContractHistoryEntry {
  id: number;
  at: string;
  action: string;
  tableName: string;
  rowId: string;
  actor: { id: number; name: string | null } | null;
  note: string | null;
  after: unknown;
}

export interface AnnexInput {
  signedOn?: string | null;
  netChangeCents: number;
  note?: string | null;
  addInstallmentSignal?: InstallmentSignal;
}

export interface FinanceDocument {
  id: number;
  type: DocumentType;
  fileName: string;
  mimeType: string;
  size: number;
  docDate: string | null;
  partnerId: number | null;
  projectId: number | null;
  amountCents: number | null;
  uploadedById: number | null;
  createdAt: string;
  cancelledAt: string | null;
  cancelNote: string | null;
  /** `label` is the record's number (KT-2026-004, PD-2601, …); list only. */
  links: { recordType: string; recordId: number; label?: string | null }[];
  /** The list only: the project (its own or its record's) and the uploader. */
  projectTitle?: string | null;
  uploadedByName?: string | null;
  /** Signed, relative to the API: pass through apiFileUrl. */
  url: string;
  downloadUrl: string;
}

export interface MissingDocument {
  kind: 'client_invoice' | 'contract' | 'bill' | 'loan';
  recordType: string;
  recordId: number;
  title: string;
  detail: string | null;
  amountCents: number | null;
}

/** What the assistant read from an invoice PDF (7.1); null = not read. */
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
