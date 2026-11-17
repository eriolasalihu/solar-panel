import { z } from 'zod';
import { FinanceCostCategory, PaymentMethod } from '@/interfaces';
import { requiredDate } from './fields';

const amount = z
  .string()
  .trim()
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, {
    message: 'Një shumë më e madhe se 0, si 1500 ose 1500.50',
  });

// Same rules as nestjs-api's invoice DTOs, checked before the request.
export const invoiceSchema = z
  .object({
    projectId: z.string().min(1, 'Zgjidhni projektin e kësaj fature'),
    number: z.string().trim().max(40, 'Maksimumi 40 karaktere'),
    amountEur: amount,
    issuedAt: requiredDate('Zgjidhni datën e lëshimit'),
    dueDate: requiredDate('Zgjidhni afatin e pagesës'),
    description: z.string().max(1000, 'Maksimumi 1000 karaktere'),
  })
  .refine((v) => !v.issuedAt || !v.dueDate || v.dueDate >= v.issuedAt, {
    message: 'Afati i pagesës nuk mund të jetë para datës së lëshimit',
    path: ['dueDate'],
  });

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;

export const paymentSchema = z.object({
  amountEur: amount,
  paidAt: requiredDate('Zgjidhni datën e pagesës'),
  method: z.nativeEnum(PaymentMethod),
  note: z.string().max(500, 'Maksimumi 500 karaktere'),
});

export type PaymentFormValues = z.infer<typeof paymentSchema>;

// ---------- Finance office ----------

// A bill ACE received or an expense (same rules as the API's cost DTOs).
export const costSchema = z.object({
  date: requiredDate('Zgjidhni datën'),
  amountEur: amount,
  category: z.nativeEnum(FinanceCostCategory),
  party: z.string().trim().max(120, 'Maksimumi 120 karaktere'),
  documentNumber: z.string().trim().max(60, 'Maksimumi 60 karaktere'),
  description: z.string().max(500, 'Maksimumi 500 karaktere'),
  dueDate: z.date().nullable(),
  paidAt: z.date().nullable(),
  projectId: z.string(),
});

export type CostFormValues = z.infer<typeof costSchema>;

/** A month's salary, paid. */
export const salaryPaymentSchema = z.object({
  amountEur: amount,
  paidAt: requiredDate('Zgjidhni datën e pagesës'),
  note: z.string().max(300, 'Maksimumi 300 karaktere'),
});

export type SalaryPaymentFormValues = z.infer<typeof salaryPaymentSchema>;

/** A person's monthly salary; empty = none set. */
export const salarySchema = z.object({
  monthlyEur: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d+(\.\d{1,2})?$/.test(v), {
      message: 'Një shumë si 900 ose 900.50',
    }),
});

export type SalaryFormValues = z.infer<typeof salarySchema>;
