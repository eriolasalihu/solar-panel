import { z } from 'zod';
import { LeadSource, LeadStatus, PartnerType } from '@/interfaces';

// Same rules as nestjs-api's CreateLeadDto.
export const leadSchema = z.object({
  fullName: z.string().trim().min(1, 'Emri është i detyrueshëm'),
  company: z.string(),
  email: z.union([
    z.literal(''),
    z.string().trim().email('Email i pavlefshëm'),
  ]),
  phone: z.string(),
  city: z.string(),
  partnerType: z.nativeEnum(PartnerType),
  source: z.nativeEnum(LeadSource),
  status: z.enum([
    LeadStatus.NEW,
    LeadStatus.CONTACTED,
    LeadStatus.QUALIFIED,
    LeadStatus.LOST,
  ]),
  estimatedKw: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d+(\.\d{1,2})?$/.test(v), {
      message: 'Një numër si 8 ose 8.5 (maks. 2 decimale)',
    }),
  notes: z.string(),
});

export type LeadFormValues = z.infer<typeof leadSchema>;
