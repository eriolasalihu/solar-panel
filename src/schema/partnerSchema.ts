import { z } from 'zod';
import { PartnerType } from '@/interfaces';

// Same rules as nestjs-api's CreatePartnerDto, checked before the request.
export const partnerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  type: z.nativeEnum(PartnerType, { message: 'Type is required' }),
  contactName: z.string(),
  email: z.union([z.literal(''), z.string().trim().email('Invalid email')]),
  phone: z.string(),
  city: z.string(),
  notes: z.string(),
});

export type PartnerFormValues = z.infer<typeof partnerSchema>;
