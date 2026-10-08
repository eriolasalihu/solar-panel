import { z } from 'zod';

// Same rules as nestjs-api's CreateSupplierDto. Country is required here
// because the column is NOT NULL (the DB default is "China").
export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  country: z.string().trim().min(1, 'Country is required'),
  contactName: z.string(),
  email: z.union([z.literal(''), z.string().trim().email('Invalid email')]),
  phone: z.string(),
  notes: z.string(),
});

export type SupplierFormValues = z.infer<typeof supplierSchema>;
