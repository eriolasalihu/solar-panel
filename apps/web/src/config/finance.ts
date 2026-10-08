import {
  IconAlertCircle,
  IconCircleCheck,
  IconCircleDashed,
  IconCircleHalf2,
  IconCircleX,
  type Icon,
} from '@tabler/icons-react';
import { InvoiceStatus, PaymentMethod, type ListFilter } from '@/interfaces';
import type { StatusLook, Tone } from './tones';

const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  [InvoiceStatus.OPEN]: 'E hapur',
  [InvoiceStatus.PARTIAL]: 'Pjesërisht e paguar',
  [InvoiceStatus.PAID]: 'E paguar',
  [InvoiceStatus.OVERDUE]: 'Me vonesë',
  [InvoiceStatus.CANCELLED]: 'E anuluar',
};

const INVOICE_STATUS_TONES: Record<InvoiceStatus, Tone> = {
  [InvoiceStatus.OPEN]: 'info',
  [InvoiceStatus.PARTIAL]: 'warning',
  [InvoiceStatus.PAID]: 'success',
  [InvoiceStatus.OVERDUE]: 'danger',
  [InvoiceStatus.CANCELLED]: 'neutral',
};

const INVOICE_STATUS_ICONS: Record<InvoiceStatus, Icon> = {
  [InvoiceStatus.OPEN]: IconCircleDashed,
  [InvoiceStatus.PARTIAL]: IconCircleHalf2,
  [InvoiceStatus.PAID]: IconCircleCheck,
  [InvoiceStatus.OVERDUE]: IconAlertCircle,
  [InvoiceStatus.CANCELLED]: IconCircleX,
};

/** How an invoice's status reads in its chip: word, tone, icon. */
export const INVOICE_STATUS_LOOKS = Object.fromEntries(
  Object.values(InvoiceStatus).map((status) => [
    status,
    {
      label: INVOICE_STATUS_LABELS[status],
      tone: INVOICE_STATUS_TONES[status],
      icon: INVOICE_STATUS_ICONS[status],
    },
  ]),
) as Record<InvoiceStatus, StatusLook>;

/** The pills above the invoices table: all, then each status. */
export const INVOICE_FILTERS: {
  value: ListFilter<InvoiceStatus>;
  label: string;
}[] = [
  { value: 'ALL', label: 'Të gjitha' },
  ...Object.values(InvoiceStatus).map((status) => ({
    value: status,
    label: INVOICE_STATUS_LABELS[status],
  })),
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.BANK_TRANSFER]: 'Transfertë bankare',
  [PaymentMethod.CASH]: 'Para në dorë',
  [PaymentMethod.CARD]: 'Kartelë',
  [PaymentMethod.OTHER]: 'Tjetër',
};

export const PAYMENT_METHOD_OPTIONS = Object.values(PaymentMethod).map(
  (value) => ({ value, label: PAYMENT_METHOD_LABELS[value] }),
);

/** Days from issue to due date on a new invoice. */
export const DEFAULT_PAYMENT_TERM_DAYS = 15;
