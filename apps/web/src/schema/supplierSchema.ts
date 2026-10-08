import { z } from 'zod';

// Same rules as nestjs-api's CreateSupplierDto. Country is required here
// because the column is NOT NULL (the DB default is "China").
export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Emri është i detyrueshëm'),
  country: z.string().trim().min(1, 'Shteti është i detyrueshëm'),
  contactName: z.string(),
  email: z.union([
    z.literal(''),
    z.string().trim().email('Email i pavlefshëm'),
  ]),
  phone: z.string(),
  notes: z.string(),
});

export type SupplierFormValues = z.infer<typeof supplierSchema>;
