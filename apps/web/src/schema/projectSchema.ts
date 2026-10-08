import { z } from 'zod';
import { UPLOAD_MAX_MB } from '@/config';
import {
  GridConnection,
  PartnerType,
  ProjectEventKind,
  ProjectEventStatus,
  SiteType,
} from '@/interfaces';
import { optionalCount, optionalText } from './fields';

// Same limits as nestjs-api's projects DTOs, checked before the request.
// Dates stay 'yyyy-MM-dd' strings (what DateInput gives and the API takes).

const decimal = (message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d+([.,]\d{1,2})?$/.test(v), { message });

const requiredText = (message: string, max: number) =>
  z.string().trim().min(1, message).max(max, `Maksimumi ${max} karaktere`);

/** A calendar day the user must pick; null while empty. */
const requiredDay = (message: string) =>
  z
    .string()
    .nullable()
    .refine((d): boolean => Boolean(d), { message });

export const projectSchema = z
  .object({
    title: requiredText('Shkruani si quhet projekti', 200),
    /** Pick an existing partner, or type a new client's name. */
    clientMode: z.enum(['existing', 'new']),
    partnerId: z.string(),
    newClientName: optionalText(200),
    newClientType: z.nativeEnum(PartnerType),
    newClientPhone: optionalText(50),
    siteType: z.nativeEnum(SiteType),
    siteDescription: optionalText(200),
    location: optionalText(200),
    capacityKw: decimal('Një numër si 50 ose 52.8'),
    batteryKwh: decimal('Një numër si 10 ose 10.5'),
    valueEur: decimal('Një shumë si 12500 ose 12500.50'),
    managerId: z.string(),
    stageDueAt: z.string().nullable(),
    contactName: optionalText(200),
    contactPhone: optionalText(50),
    monthlyConsumptionKwh: optionalCount,
    roofDescription: optionalText(500),
    panels: optionalText(200),
    inverter: optionalText(200),
    connection: z.nativeEnum(GridConnection),
    installer: optionalText(200),
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    notes: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    if (v.clientMode === 'existing' && !v.partnerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Zgjidhni klientin',
        path: ['partnerId'],
      });
    }
    if (v.clientMode === 'new' && !v.newClientName.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Shkruani emrin e klientit të ri',
        path: ['newClientName'],
      });
    }
    if (v.startDate && v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Dorëzimi nuk mund të jetë para fillimit',
        path: ['endDate'],
      });
    }
  });

export type ProjectFormValues = z.infer<typeof projectSchema>;

/** "Kalo te faza tjetër": the new stage's deadline, and a reason if forced. */
export const stageMoveSchema = z
  .object({
    force: z.boolean(),
    stageDueAt: z.string().nullable(),
    reason: optionalText(500),
  })
  .refine((v) => !v.force || v.reason.trim() !== '', {
    message: 'Shkruani pse kalon pa e plotësuar listën',
    path: ['reason'],
  });

export type StageMoveFormValues = z.infer<typeof stageMoveSchema>;

export const stageDueSchema = z.object({
  stageDueAt: requiredDay('Zgjidhni datën'),
});

export type StageDueFormValues = z.infer<typeof stageDueSchema>;

export const checklistItemSchema = z.object({
  label: requiredText('Shkruani pikën', 200),
});

export type ChecklistItemFormValues = z.infer<typeof checklistItemSchema>;

export const projectEventSchema = z.object({
  projectId: z.string().min(1, 'Zgjidhni projektin'),
  date: requiredDay('Zgjidhni ditën'),
  time: z.string().refine((v) => v === '' || /^\d{2}:\d{2}$/.test(v), {
    message: 'Ora si 09:00',
  }),
  title: requiredText('Shkruani çka do të bëhet', 200),
  note: optionalText(1000),
  kind: z.nativeEnum(ProjectEventKind),
  status: z.nativeEnum(ProjectEventStatus),
});

export type ProjectEventFormValues = z.infer<typeof projectEventSchema>;

export const projectReportSchema = z.object({
  text: requiredText('Shkruani çka u bë sot', 5000),
});

export type ProjectReportFormValues = z.infer<typeof projectReportSchema>;

export const projectDocumentSchema = z.object({
  category: z.string().min(1, 'Zgjidhni çfarë dokumenti është'),
  file: z
    .instanceof(File)
    .nullable()
    .refine((f): boolean => f !== null, { message: 'Zgjidhni dokumentin' })
    .refine((f) => !f || f.size <= UPLOAD_MAX_MB * 1024 * 1024, {
      message: `Dokumenti është më i madh se ${UPLOAD_MAX_MB} MB`,
    }),
});

export type ProjectDocumentFormValues = z.infer<typeof projectDocumentSchema>;

export const projectIssueSchema = z.object({
  title: requiredText('Shkruani çka nuk shkon', 200),
  detail: optionalText(2000),
});

export type ProjectIssueFormValues = z.infer<typeof projectIssueSchema>;

export const resolveIssueSchema = z.object({
  resolution: requiredText('Shkruani si u zgjidh problemi', 2000),
});

export type ResolveIssueFormValues = z.infer<typeof resolveIssueSchema>;
