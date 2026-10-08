import { z } from 'zod';
import { PaymentMethod } from '@/interfaces';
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
