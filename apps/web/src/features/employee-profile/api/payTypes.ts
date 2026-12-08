import type { PayMethod, ProfileDocument } from './profileTypes';

// Paga dhe bonuset and certificates (phase 3).

/** Every amount is null until "Shfaq" (rule A-4). */
export interface PayPayload {
  shown: boolean;
  audience: string;
  current: {
    grossCents: number | null;
    hasSalary: boolean;
    fromOn: string | null;
    /** Still the number typed in Financa → Pagat (no change written here). */
    fromFinance: boolean;
  };
  details: {
    method: PayMethod | null;
    bank: string | null;
    accountMasked: string | null;
    pensionEmployeeBp: number | null;
    pensionEmployerBp: number | null;
    pensionText: string | null;
  };
  changes: {
    id: number;
    fromOn: string;
    previousCents: number | null;
    grossCents: number | null;
    firstRow: boolean;
    upcoming: boolean;
    reason: string | null;
    approvedBy: string | null;
    annex: ProfileDocument | null;
    cancelled: { at: string; by: string | null; note: string | null } | null;
  }[];
  bonuses: {
    id: number;
    paidOn: string;
    amountCents: number | null;
    reason: string;
    approvedBy: string | null;
    cancelled: { at: string; by: string | null; note: string | null } | null;
  }[];
}

export interface SalaryInput {
  grossCents: number;
  fromOn: string;
  reason: string;
}

export interface BonusInput {
  amountCents: number;
  paidOn: string;
  reason: string;
}

export interface PayDetailsInput {
  method?: PayMethod;
  bank?: string | null;
  /** The full account; never sent back. Leave out to keep it. */
  account?: string | null;
  pensionEmployeeBp?: number | null;
  pensionEmployerBp?: number | null;
}

export interface CertificateInput {
  name: string;
  issuedOn?: string | null;
  expiresOn?: string | null;
}
