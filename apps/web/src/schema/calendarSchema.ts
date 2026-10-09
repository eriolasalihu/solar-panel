import { z } from 'zod';
import { optionalText } from './fields';

// "Shto në kalendar": a title and a day are enough; no hour = all day.

const HOUR = /^\d{2}:\d{2}$/;

/** '' (none) or "HH:mm". */
const optionalHour = z
  .string()
  .refine((v) => v === '' || HOUR.test(v), { message: 'Ora si 09:00' });

export const calendarEntrySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Shkruani çka është')
      .max(200, 'Maksimumi 200 karaktere'),
    /** 'yyyy-MM-dd'; null while empty. */
    date: z
      .string()
      .nullable()
      .refine((d): boolean => Boolean(d), { message: 'Zgjidhni ditën' }),
    time: optionalHour,
    endTime: optionalHour,
    category: z.enum([
      'MEETING',
      'SITE',
      'DEADLINE',
      'MONEY',
      'DELIVERY',
      'OTHER',
    ]),
    /** A project id, or '' for none. */
    projectId: z.string(),
    note: optionalText(1000),
  })
  // An end only makes sense after a start ("HH:mm" compares as text).
  .superRefine(({ time, endTime }, ctx) => {
    if (!endTime) return;
    if (!time) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'Shkruani fillimisht orën e fillimit',
      });
    } else if (endTime <= time) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'Duhet të jetë pas orës së fillimit',
      });
    }
  });

export type CalendarEntryFormValues = z.infer<typeof calendarEntrySchema>;
