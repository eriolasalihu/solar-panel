import { apiClient } from '@/api/client';
import type { InstallmentStatus } from './types';

// Financa v2 · phase 4: what a project costs (spec 6.5), the margin table
// (8.1) and Projektet → Paratë (8.12).

export interface MarginRow {
  project: { id: number; title: string; code: string | null };
  contractNetCents: number;
  /** Invoiced gross ÷ contract gross, 0–1. */
  invoicedShare: number;
  invoicedNetCents: number;
  costSoFarCents: number;
  budgetCents: number | null;
  marginSoFarCents: number;
  expectedMarginCents: number;
  financedByAceCents: number;
  overBudget: boolean;
}

export interface ProjectMoneyPage {
  project: { id: number; title: string; code: string; stage: string };
  /** "Paratë e projektit · Pozicioni sot": with TVSH. */
  cash: {
    collectedCents: number;
    paidCents: number;
    positionCents: number;
    lines: {
      direction: 'in' | 'out';
      label: string;
      on: string | null;
      status?: string;
      cents: number;
    }[];
  };
  contractGrossCents: number;
  contractNetCents: number;
  invoicedGrossCents: number;
  invoicedNetCents: number;
  collectedGrossCents: number;
  leftGrossCents: number;
  materialCents: number;
  workCents: number;
  costSoFarCents: number;
  financedByAceCents: number;
  marginSoFarCents: number;
  expectedMarginCents: number;
  overBudget: boolean;
  finished: boolean;
  budget: {
    calculationId: number;
    on: string;
    totalCents: number;
    labourCents: number;
  } | null;
  installments: {
    id: number;
    contractId: number;
    no: number;
    label: string;
    shareBp: number | null;
    amountGrossCents: number;
    status: InstallmentStatus;
    expectedOn: string | null;
  }[];
  material: {
    rows: {
      productId: number;
      name: string;
      category: string;
      unit: string;
      qty: number;
      unitCostCents: number;
      costFrom: 'fatura' | 'katalogu';
      cents: number;
    }[];
    byBudget: {
      key: string;
      label: string;
      budgetCents: number | null;
      issuedCents: number;
      leftCents: number | null;
    }[];
  };
  work: {
    supplier: { id: number; name: string } | null;
    name: string;
    cents: number;
    bills: {
      billId: number;
      supplierNo: string;
      issuedOn: string;
      category: string | null;
      status: string;
      netCents: number;
    }[];
  }[];
  terreniPct: number | null;
  invoicedPct: number | null;
  invoicingBehind: boolean;
}

const base = '/finance/v2';

export const projectsApi = {
  margins: async () =>
    (await apiClient.get<MarginRow[]>(`${base}/projects/margins`)).data,
  money: async (id: number) =>
    (await apiClient.get<ProjectMoneyPage>(`${base}/projects/${id}/money`))
      .data,
};
