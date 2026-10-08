import { isBefore, parseISO, startOfDay } from 'date-fns';
import { useMemo } from 'react';
import { useProjectFinance } from '@/api/queries';
import type { PaymentState } from '@/config';
import { InvoiceStatus } from '@/interfaces';

/**
 * "Pagesat" on a project's profile: each invoice as paid, due (the date
 * has come and money is still owed) or later (not due yet). Cancelled
 * invoices are left out; managing them happens on the Finance page.
 */
export function useProjectPayments(projectId: number) {
  const { data, isLoading, isError } = useProjectFinance(projectId);

  const rows = useMemo(() => {
    const today = startOfDay(new Date());
    return (data?.invoices ?? [])
      .filter((invoice) => invoice.status !== InvoiceStatus.CANCELLED)
      .map((invoice) => {
        const state: PaymentState =
          invoice.status === InvoiceStatus.PAID
            ? 'paid'
            : isBefore(today, parseISO(invoice.dueDate))
              ? 'later'
              : 'due';
        return { invoice, state };
      });
  }, [data]);

  return {
    rows,
    totals: data?.totals ?? null,
    loading: isLoading,
    failed: isError,
  };
}
