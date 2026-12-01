import { skipToken, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import { bankApi, type LinkInput, type LoanRow } from '../api/bank';

// Phase 3 hooks. Same keys and invalidation as the rest of Financa v2.
const AFFECTED = [['finance']] as const;
const k = (...parts: unknown[]) => ['finance', 'v2', ...parts] as const;

export const useBankAccounts = () =>
  useQuery({ queryKey: k('bank-accounts'), queryFn: bankApi.accounts });

export const useBankLines = (q: {
  accountId?: number;
  unlinked?: boolean;
  take?: number;
}) =>
  useQuery({
    queryKey: k('bank-lines', q),
    queryFn: () => bankApi.lines(q),
  });

export const useBankImports = () =>
  useQuery({ queryKey: k('bank-imports'), queryFn: bankApi.imports });

export const useBankImport = (id: number | null) =>
  useQuery({
    queryKey: k('bank-import', id),
    queryFn: id === null ? skipToken : () => bankApi.getImport(id),
  });

export const useSupplierPayments = () =>
  useQuery({
    queryKey: k('supplier-payments'),
    queryFn: bankApi.supplierPayments,
  });

export const useLoans = () =>
  useQuery({ queryKey: k('loans'), queryFn: bankApi.loans });

export const useLoan = (id: number | null) =>
  useQuery({
    queryKey: k('loan', id),
    queryFn: id === null ? skipToken : () => bankApi.loan(id),
  });

export const usePlanned = () =>
  useQuery({ queryKey: k('planned'), queryFn: bankApi.planned });

export const useTaxes = () =>
  useQuery({ queryKey: k('taxes'), queryFn: bankApi.taxes });

export const useForecast = (enabled = true) =>
  useQuery({ queryKey: k('forecast'), queryFn: bankApi.forecast, enabled });

// ---------- Writes ----------

export const useUpdateBankAccount = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      openingCents?: number;
      openingOn?: string | null;
      iban?: string | null;
    }) => {
      const { id, ...input } = v;
      return bankApi.updateAccount(id, input);
    },
    invalidate: AFFECTED,
    successMessage: 'Llogaria u ruajt',
  });

export const useProposeBankImport = () =>
  useApiMutation({
    mutationFn: (v: { documentId: number; bankAccountId: number }) =>
      bankApi.propose(v.documentId, v.bankAccountId),
    invalidate: AFFECTED,
  });

export const useConfirmBankImport = () =>
  useApiMutation({
    mutationFn: (id: number) => bankApi.confirm(id),
    invalidate: AFFECTED,
    successMessage: (r) =>
      `Importi u konfirmua: ${r.linked} të lidhura, ${r.unlinked} pa lidhje`,
  });

export const useCancelBankImport = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      bankApi.cancelImport(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Importi u anulua',
  });

export const useLinkBankLine = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: LinkInput }) =>
      bankApi.linkLine(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Linja u lidh',
  });

export const useReadLoanPlan = () =>
  useApiMutation({
    mutationFn: (documentId: number) => bankApi.readPlan(documentId),
  });

export const useCreateLoan = () =>
  useApiMutation({
    mutationFn: bankApi.createLoan,
    invalidate: AFFECTED,
    successMessage: 'Kredia u ruajt',
  });

export const useNewLoanPlan = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      documentId?: number | null;
      rows: LoanRow[];
      principalCents?: number;
    }) => {
      const { id, ...input } = v;
      return bankApi.newPlan(id, input);
    },
    invalidate: AFFECTED,
    successMessage: 'Plani i ri u ruajt',
  });

export const useUpdateLoan = () =>
  useApiMutation({
    mutationFn: (v: { id: number; bankSubject: string | null }) =>
      bankApi.updateLoan(v.id, { bankSubject: v.bankSubject }),
    invalidate: AFFECTED,
    successMessage: 'Kredia u ruajt',
  });

export const useMarkLoanLinePaid = () =>
  useApiMutation({
    mutationFn: (v: { lineId: number; paidOn: string }) =>
      bankApi.markLoanLinePaid(v.lineId, v.paidOn),
    invalidate: AFFECTED,
    successMessage: 'Kësti u shënua i paguar',
  });

export const useSetOverdraft = () =>
  useApiMutation({
    mutationFn: bankApi.setOverdraft,
    invalidate: AFFECTED,
    successMessage: 'Overdrafti u ruajt',
  });

export const useAddPlanned = () =>
  useApiMutation({
    mutationFn: bankApi.addPlanned,
    invalidate: AFFECTED,
    successMessage: 'Pagesa u planifikua',
  });

export const useDonePlanned = () =>
  useApiMutation({
    mutationFn: (id: number) => bankApi.donePlanned(id),
    invalidate: AFFECTED,
    successMessage: 'U shënua e kryer',
  });

export const useCancelPlanned = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      bankApi.cancelPlanned(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Pagesa e planifikuar u hoq',
  });

export const useTaxDone = () =>
  useApiMutation({
    mutationFn: (v: { id: number; done: boolean }) =>
      bankApi.taxDone(v.id, v.done),
    invalidate: AFFECTED,
  });

export const useUpdateTax = () =>
  useApiMutation({
    mutationFn: (v: { id: number; dueOn: string }) =>
      bankApi.updateTax(v.id, { dueOn: v.dueOn }),
    invalidate: AFFECTED,
    successMessage: 'Afati u ndryshua',
  });

export const useCompareKartela = () =>
  useApiMutation({
    mutationFn: (v: { supplierId: number; documentId: number }) =>
      bankApi.compareKartela(v.supplierId, v.documentId),
    invalidate: AFFECTED,
  });
