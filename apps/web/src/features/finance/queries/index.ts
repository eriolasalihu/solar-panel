import { skipToken, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import { financeV2 } from '../api/financeV2';
import type {
  AnnexInput,
  ContractInput,
  ContractType,
  DocumentType,
  InstallmentPlanInput,
  InvoiceInput,
} from '../api/types';

// Everything of Financa v2 lives under ['finance', ...], next to the live
// Financa, so one invalidation refreshes every money figure on screen.
const AFFECTED = [['finance']] as const;
const k = (...parts: unknown[]) => ['finance', 'v2', ...parts] as const;

/**
 * Which Financa to show; asked once per session (the flag is a server env).
 * `enabled` lets the app frame ask only while a Financa page is open.
 */
export const useFinanceStatus = (enabled = true) =>
  useQuery({
    queryKey: k('status'),
    queryFn: financeV2.status,
    staleTime: 5 * 60_000,
    enabled,
  });

export const useFinanceOverview = () =>
  useQuery({ queryKey: k('overview'), queryFn: financeV2.overview });

export const useFinanceSot = (enabled = true) =>
  useQuery({ queryKey: k('sot'), queryFn: financeV2.sot, enabled });

export const useContracts = (type?: ContractType) =>
  useQuery({
    queryKey: k('contracts', type ?? 'all'),
    queryFn: () => financeV2.contracts(type),
  });

export const useContract = (id: number | null) =>
  useQuery({
    queryKey: k('contract', id),
    queryFn: id === null ? skipToken : () => financeV2.contract(id),
  });

export const useContractHistory = (id: number | null) =>
  useQuery({
    queryKey: k('contract-history', id),
    queryFn: id === null ? skipToken : () => financeV2.contractHistory(id),
  });

export const useProjectsWithoutContract = () =>
  useQuery({
    queryKey: k('projects-without-contract'),
    queryFn: financeV2.projectsWithoutContract,
  });

export const useInvoicesSummary = (year?: number) =>
  useQuery({
    queryKey: k('invoices-summary', year ?? 'now'),
    queryFn: () => financeV2.invoicesSummary(year),
  });

export const useClientInvoices = () =>
  useQuery({ queryKey: k('invoices'), queryFn: financeV2.invoices });

export const useFinanceDocuments = (type?: DocumentType) =>
  useQuery({
    queryKey: k('documents', type ?? 'all'),
    queryFn: () => financeV2.documents(type),
  });

export const useMissingDocuments = () =>
  useQuery({
    queryKey: k('documents-missing'),
    queryFn: financeV2.missingDocuments,
  });

export const useDocumentsFor = (recordType: string, recordId: number | null) =>
  useQuery({
    queryKey: k('documents-for', recordType, recordId),
    queryFn:
      recordId === null
        ? skipToken
        : () => financeV2.documentsFor(recordType, recordId),
  });

// ---------- Writes ----------

export const useCreateContract = () =>
  useApiMutation({
    mutationFn: (input: ContractInput) => financeV2.createContract(input),
    invalidate: AFFECTED,
    successMessage: (c) => `Kontrata ${c.number} u ruajt`,
  });

export const useAddAnnex = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: AnnexInput }) =>
      financeV2.addAnnex(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Aneksi u ruajt',
  });

export const useReplacePlan = () =>
  useApiMutation({
    mutationFn: (v: { id: number; installments: InstallmentPlanInput[] }) =>
      financeV2.replacePlan(v.id, v.installments),
    invalidate: AFFECTED,
    successMessage: 'Plani i pagesave u ruajt',
  });

export const useFaturo = () =>
  useApiMutation({
    mutationFn: (installmentId: number) => financeV2.faturo(installmentId),
    invalidate: AFFECTED,
    successMessage: 'U dërgua te Erza: lëshoje faturën në Pro-Data',
  });

export const useMarkReady = () =>
  useApiMutation({
    mutationFn: (installmentId: number) => financeV2.markReady(installmentId),
    invalidate: AFFECTED,
    successMessage: 'Kësti u shënua gati për faturim',
  });

export const useSetExpected = () =>
  useApiMutation({
    mutationFn: (v: { installmentId: number; expectedOn: string | null }) =>
      financeV2.setExpected(v.installmentId, v.expectedOn),
    invalidate: AFFECTED,
    successMessage: 'Data e pritur u ruajt',
  });

export const useCreateClientInvoice = () =>
  useApiMutation({
    mutationFn: (input: InvoiceInput) => financeV2.createInvoice(input),
    invalidate: AFFECTED,
    successMessage: (r) =>
      `Fatura ${r.invoice.prodataNo ?? ''} u ruajt`.replace('  ', ' '),
  });

export const useMarkPaid = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      paidOn: string;
      amountCents: number;
      note?: string | null;
    }) =>
      financeV2.markPaid(v.id, {
        paidOn: v.paidOn,
        amountCents: v.amountCents,
        note: v.note,
      }),
    invalidate: AFFECTED,
    successMessage: 'Pagesa u shënua',
  });

export const useCancelInvoice = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      financeV2.cancelInvoice(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Fatura u anulua',
  });

export const useUploadFinanceDocument = () =>
  useApiMutation({
    mutationFn: (v: {
      file: File;
      type: DocumentType;
      docDate?: string;
      partnerId?: number;
      projectId?: number;
    }) => financeV2.uploadDocument(v.file, v),
    invalidate: AFFECTED,
  });

export const useLinkDocument = () =>
  useApiMutation({
    mutationFn: (v: { id: number; recordType: string; recordId: number }) =>
      financeV2.linkDocument(v.id, v.recordType, v.recordId),
    invalidate: AFFECTED,
    successMessage: 'Dokumenti u lidh',
  });

export const useCancelDocument = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      financeV2.cancelDocument(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Dokumenti u anulua (skedari mbetet në arkiv)',
  });
