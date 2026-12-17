import { z } from 'zod';
import { DamageLocation, DamageStatus, StockUnit } from '@/interfaces';
import { count, optionalDecimal, optionalText, requiredDate } from './fields';

// Same limits as nestjs-api's stock DTOs, checked before the request.

const productId = z.string().min(1, 'Zgjidhni produktin');

export const stockRequestSchema = z.object({
  productId,
  quantity: count(1),
  projectId: z.string(),
  note: optionalText(500),
});

export type StockRequestFormValues = z.infer<typeof stockRequestSchema>;

export const rejectRequestSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Shkruani arsyen e refuzimit')
    .max(500, 'Maksimumi 500 karaktere'),
});

export type RejectRequestFormValues = z.infer<typeof rejectRequestSchema>;

export const stockInSchema = z.object({
  productId,
  quantity: count(1),
  occurredAt: requiredDate('Zgjidhni datën e hyrjes'),
  note: optionalText(500),
  /** "Stoku doganor" instead of the normal stock. */
  customs: z.boolean(),
  /** The supplier the goods came from: an id, or '' for none. */
  supplierId: z.string(),
});

export type StockInFormValues = z.infer<typeof stockInSchema>;

export const stockAdjustSchema = z.object({
  productId,
  countedQuantity: count(0, 'Shkruani sasinë e numëruar'),
  note: z
    .string()
    .trim()
    .min(1, 'Shkruani arsyen e korrigjimit')
    .max(500, 'Maksimumi 500 karaktere'),
});

export type StockAdjustFormValues = z.infer<typeof stockAdjustSchema>;

const specText = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Shkruani ${label}`)
    .max(200, 'Maksimumi 200 karaktere');

export const stockProfileSchema = z.object({
  unit: z.nativeEnum(StockUnit),
  minQuantity: count(0, 'Shkruani minimumin (0 nëse s’ka)'),
  warehouseId: z.string(),
  location: optionalText(200),
  packaging: optionalText(200),
  storageNote: optionalText(500),
  specs: z
    .array(z.object({ label: specText('emrin'), value: specText('vlerën') }))
    .max(30, 'Maksimumi 30 specifika'),
  // "Për kalkulim": what the engineer's calculator needs.
  vocVolts: optionalDecimal({ min: 1, max: 1000 }),
  maxDcVolts: optionalDecimal({ min: 50, max: 2000 }, true),
  areaM2: optionalDecimal({ min: 0.1, max: 20 }),
});

export type StockProfileFormValues = z.infer<typeof stockProfileSchema>;

export const warehouseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Shkruani emrin e depos')
    .max(100, 'Maksimumi 100 karaktere'),
});

export type WarehouseFormValues = z.infer<typeof warehouseSchema>;

export const shipmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Shkruani emrin e dërgesës')
      .max(200, 'Maksimumi 200 karaktere'),
    origin: optionalText(200),
    supplierId: z.string(),
    // The (customs) depot, or straight to a project's site (never stock).
    destination: z.enum(['depot', 'site']),
    projectId: z.string(),
    expectedAt: requiredDate('Zgjidhni datën e pritshme të mbërritjes'),
    notes: optionalText(1000),
    lines: z
      .array(z.object({ productId, quantity: count(1) }))
      .min(1, 'Shtoni të paktën një produkt')
      // One line per product: the same product twice is a typo.
      .superRefine((lines, ctx) => {
        const seen = new Set<string>();
        lines.forEach((line, index) => {
          if (line.productId && seen.has(line.productId)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Ky produkt është tashmë në listë',
              path: [index, 'productId'],
            });
          }
          seen.add(line.productId);
        });
      }),
  })
  .superRefine((v, ctx) => {
    if (v.destination === 'site' && !v.projectId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Zgjidhni projektin ku shkon malli',
        path: ['projectId'],
      });
    }
  });

export type ShipmentFormValues = z.infer<typeof shipmentSchema>;

export const receiveShipmentSchema = z.object({
  receivedAt: requiredDate('Zgjidhni datën e pranimit'),
  // Parts sent on straight to project sites; `quantities` follow the
  // shipment's lines in order ("" = none). The rest enters the depot (the
  // modal checks no more is sent on than arrived).
  sites: z
    .array(
      z.object({
        projectId: z.string().min(1, 'Zgjidhni projektin'),
        quantities: z
          .array(z.string().regex(/^\d*$/, 'Vetëm numër i plotë'))
          .refine((qs) => qs.some((q) => Number(q) > 0), {
            message: 'Shkruani sa shkon në këtë projekt',
          }),
      }),
    )
    // One block per project: the same project twice is a typo.
    .superRefine((sites, ctx) => {
      const seen = new Set<string>();
      sites.forEach((site, index) => {
        if (site.projectId && seen.has(site.projectId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Ky projekt është zgjedhur tashmë',
            path: [index, 'projectId'],
          });
        }
        seen.add(site.projectId);
      });
    }),
});

export type ReceiveShipmentFormValues = z.infer<typeof receiveShipmentSchema>;

export const damageReportSchema = z
  .object({
    productId,
    quantity: count(1),
    location: z.union([
      z.nativeEnum(DamageLocation),
      z.literal('').refine(() => false, { message: 'Zgjidhni ku u gjet' }),
    ]),
    description: z
      .string()
      .trim()
      .min(1, 'Shkruani çka është dëmtuar')
      .max(1000, 'Maksimumi 1000 karaktere'),
    projectId: z.string(),
    shipmentId: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.location === DamageLocation.SITE && !v.projectId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Zgjidhni projektin ku u gjet dëmi',
        path: ['projectId'],
      });
    }
  });

export type DamageReportFormValues = z.infer<typeof damageReportSchema>;

/** Returning or writing off needs a note; it goes into the stock history. */
export const damageDecisionSchema = z
  .object({
    decision: z.union([
      z.enum([
        DamageStatus.REPAIRED,
        DamageStatus.RETURNED,
        DamageStatus.WRITTEN_OFF,
      ]),
      z.literal('').refine(() => false, {
        message: 'Zgjidhni çka do të bëhet me mallin',
      }),
    ]),
    note: optionalText(500),
  })
  .superRefine((v, ctx) => {
    if (v.decision && v.decision !== DamageStatus.REPAIRED && !v.note.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Shkruani arsyen ose shënimin e vendimit.',
        path: ['note'],
      });
    }
  });

export type DamageDecisionFormValues = z.infer<typeof damageDecisionSchema>;
