import { skipToken, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import {
  moneyOut,
  type BillInput,
  type CreditNoteInput,
  type SupplierRow,
  type SupplierType,
} from '../api/moneyOut';

// Phase 2 hooks. Same keys and invalidation as the rest of Financa v2: one
// write refreshes every money figure on screen.
const AFFECTED = [['finance']] as const;
const k = (...parts: unknown[]) => ['finance', 'v2', ...parts] as const;

export const useBillsSummary = () =>
  useQuery({ queryKey: k('bills-summary'), queryFn: moneyOut.billsSummary });

export const useBills = () =>
  useQuery({ queryKey: k('bills'), queryFn: moneyOut.bills });

export const useBill = (id: number | null) =>
  useQuery({
    queryKey: k('bill', id),
    queryFn: id === null ? skipToken : () => moneyOut.bill(id),
  });

export const useBillHistory = (id: number | null) =>
  useQuery({
    queryKey: k('bill-history', id),
    queryFn: id === null ? skipToken : () => moneyOut.billHistory(id),
  });

export const useCategories = (enabled = true) =>
  useQuery({
    queryKey: k('categories'),
    queryFn: moneyOut.categories,
    enabled,
    staleTime: 10 * 60_000,
  });

export const useSuppliersV2 = () =>
  useQuery({ queryKey: k('suppliers'), queryFn: moneyOut.suppliers });

export const useSupplierOptions = (enabled = true) =>
  useQuery({
    queryKey: k('supplier-options'),
    queryFn: moneyOut.supplierOptions,
    enabled,
  });

export const useClientsV2 = (enabled = true) =>
  useQuery({ queryKey: k('clients'), queryFn: moneyOut.clients, enabled });

export const useSupplierCard = (id: number | null) =>
  useQuery({
    queryKey: k('supplier', id),
    queryFn: id === null ? skipToken : () => moneyOut.supplier(id),
  });

// ---------- Writes ----------

export const useCreateBill = () =>
  useApiMutation({
    mutationFn: (input: BillInput) => moneyOut.createBill(input),
    invalidate: AFFECTED,
    successMessage: (r) => `Fatura ${r.bill.supplierNo} u ruajt`,
  });

export const useUpdateBill = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      input: Parameters<typeof moneyOut.updateBill>[1];
    }) => moneyOut.updateBill(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'U ruajt',
  });

export const useBillNote = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      moneyOut.billNote(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Shënimi u ruajt',
  });

export const useDecideBill = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      decision: 'ACCEPT_DIFFERENCE' | 'REQUEST_CREDIT_NOTE';
      note?: string | null;
    }) => moneyOut.decide(v.id, v.decision, v.note),
    invalidate: AFFECTED,
    successMessage: (b) =>
      b.status === 'pranuar_me_diference'
        ? 'Diferenca u pranua'
        : 'U kërkua nota kreditore',
  });

export const useBillCreditNote = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: CreditNoteInput }) =>
      moneyOut.billCreditNote(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Nota kreditore u ruajt',
  });

export const useCancelBill = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note: string }) =>
      moneyOut.cancelBill(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'Fatura u anulua',
  });

export const useCreateSupplier = () =>
  useApiMutation({
    mutationFn: (v: { name: string; supplierType?: SupplierType | null }) =>
      moneyOut.createSupplier(v),
    invalidate: AFFECTED,
    successMessage: (s) => `${s.name} u shtua`,
  });

export const useUpdateSupplier = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      input: Parameters<typeof moneyOut.updateSupplier>[1];
    }) => moneyOut.updateSupplier(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Të dhënat u ruajtën',
  });

export const useAddBankAccount = () =>
  useApiMutation({
    mutationFn: (v: { id: number; iban: string; bank: string | null }) =>
      moneyOut.addBankAccount(v.id, v.iban, v.bank),
    invalidate: AFFECTED,
    successMessage: 'Llogaria u shtua (pa verifikuar)',
  });

export const useVerifyBankAccount = () =>
  useApiMutation({
    mutationFn: (v: { accountId: number; note: string }) =>
      moneyOut.verifyBankAccount(v.accountId, v.note),
    invalidate: AFFECTED,
    successMessage: 'Llogaria u shënua e verifikuar',
  });

export const useAddSupplierPayment = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      paidOn: string;
      amountCents: number;
      note?: string | null;
    }) => moneyOut.addPayment(v.id, v),
    invalidate: AFFECTED,
    successMessage: 'Pagesa u shënua',
  });

export const useCancelSupplierPayment = () =>
  useApiMutation({
    mutationFn: (v: { paymentId: number; note: string }) =>
      moneyOut.cancelPayment(v.paymentId, v.note),
    invalidate: AFFECTED,
    successMessage: 'Pagesa u anulua',
  });

export const useSupplierCreditNote = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: CreditNoteInput }) =>
      moneyOut.supplierCreditNote(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Nota kreditore u ruajt',
  });

export type { SupplierRow };
