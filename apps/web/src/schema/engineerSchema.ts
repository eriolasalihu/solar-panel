import { z } from 'zod';
import { CALC_PARAM_FIELDS } from '@/config';
import { ProjectEventKind, RoofType, type ICalcParams } from '@/interfaces';
import { parseDecimal } from '@/utils';
import { count, decimal, optionalText } from './fields';

// The engineer workspace's forms. Numbers are typed as text and accept
// "9000" as well as "9 000" or "0,085".

export const calcInputSchema = z.object({
  client: z
    .string()
    .trim()
    .min(1, 'Zgjidhni klientin ose shkruani emrin')
    .max(120, 'Maksimumi 120 karaktere'),
  annualKwh: decimal({ min: 100, max: 10_000_000 }, 'Shkruani konsumin vjetor'),
  city: z.string().min(1, 'Zgjidhni vendin'),
  roofAreaM2: decimal({ min: 1, max: 100_000 }, 'Shkruani sipërfaqen'),
  roofType: z.nativeEnum(RoofType),
  distanceM: decimal({ min: 0, max: 1000 }, 'Shkruani distancën'),
});

export type CalcInputFormValues = z.infer<typeof calcInputSchema>;

type ParamKey = (typeof CALC_PARAM_FIELDS)[number]['key'];

/** Each setting within the range "Cilësimet" allows. */
const paramShape = Object.fromEntries(
  CALC_PARAM_FIELDS.map(({ key, min, max }) => [key, decimal({ min, max })]),
) as Record<ParamKey, ReturnType<typeof decimal>>;

export const calcParamsSchema = z.object({
  ...paramShape,
  specificYieldOverride: z
    .string()
    .trim()
    .refine(
      (v) => {
        if (v === '') return true;
        const value = parseDecimal(v);
        return value !== null && value >= 500 && value <= 2500;
      },
      { message: 'Bosh, ose nga 500 deri në 2 500' },
    ),
});

export type CalcParamsFormValues = Record<keyof ICalcParams, string>;

export const reserveSchema = z.object({
  projectId: z.string().min(1, 'Zgjidhni projektin'),
  itemId: z.string().min(1, 'Zgjidhni artikullin'),
  quantity: count(1),
});

export type ReserveFormValues = z.infer<typeof reserveSchema>;

export const agendaSchema = z.object({
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Zgjidhni orën'),
  title: z
    .string()
    .trim()
    .min(1, 'Shkruani çka është')
    .max(120, 'Maksimumi 120 karaktere'),
  detail: optionalText(200),
  projectId: z.string().min(1, 'Zgjidhni projektin'),
  /** A ProjectEventKind, or '' to let the server choose. */
  kind: z.union([z.nativeEnum(ProjectEventKind), z.literal('')]),
});

export type AgendaFormValues = z.infer<typeof agendaSchema>;

export const taskProgressSchema = z.object({
  progress: decimal({ min: 0, max: 100_000 }, 'Shkruani sa është kryer'),
  target: decimal({ min: 0.01, max: 100_000 }, 'Shkruani sa është gjithsej'),
});

export type TaskProgressFormValues = z.infer<typeof taskProgressSchema>;

export const noteSchema = z.object({
  title: optionalText(200),
  /** May be empty when the note has photos (checked in the form). */
  body: z.string().max(20_000, 'Maksimumi 20 000 karaktere'),
  /** A project's id, or '' for a general note. */
  projectId: z.string(),
  pinned: z.boolean(),
});

export type NoteFormValues = z.infer<typeof noteSchema>;
