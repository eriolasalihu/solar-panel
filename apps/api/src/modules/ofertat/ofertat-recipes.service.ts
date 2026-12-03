import { OFERTAT_TX } from './ofertat-tx';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OfferBasis, OfferProjectType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { OFERTAT_NO_PERMISSION } from './ofertat-access';
import { OfertatContext } from './ofertat.guard';
import { OfertatLimitsService } from './ofertat-limits.service';
import { Basis } from './shared/ofertat-engine';

type Tx = Prisma.TransactionClient | PrismaService;

export interface RecipeLineBody {
  costGroupKey: string;
  label: string;
  productId?: number | null;
  serviceKey?: string | null;
  basis: OfferBasis;
  factor: string;
  unit: string;
  leadTimeWeeks?: number | null;
}

export interface RecipeBody {
  name: string;
  projectType: OfferProjectType;
  roofType?: string | null;
  mountType?: string | null;
  /** The reserve for risks, in % ("3" = 3%). */
  reservePct: string;
  lines: RecipeLineBody[];
}

export const BASIS_LABELS: Record<OfferBasis, string> = {
  PER_PANEL: 'për panel',
  PER_INVERTER: 'për invertor',
  PER_KWP: 'për kWp',
  FIXED: 'shumë e plotë',
};

/** The engine's name of a basis. */
export const engineBasis = (b: OfferBasis): Basis =>
  ({
    PER_PANEL: 'per_panel',
    PER_INVERTER: 'per_inverter',
    PER_KWP: 'per_kwp',
    FIXED: 'fixed',
  })[b] as Basis;

const TYPE_LABEL: Record<OfferProjectType, string> = {
  KULM: 'kulm',
  TOKE: 'tokë',
};

const include = {
  lines: {
    orderBy: { sort: 'asc' },
  },
} as const;

type RecipeRow = Prisma.OfferRecipeGetPayload<{ include: typeof include }>;

/** "3", "3,5" → 300, 350 bp; at most two decimals, 0–50%. */
const bpOf = (raw: string) => {
  const text = String(raw ?? '')
    .trim()
    .replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    throw new BadRequestException('Rezerva nuk vlen.');
  const [whole, frac = ''] = text.split('.');
  const bp = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (bp > 5000) throw new BadRequestException('Rezerva kalon 50%.');
  return bp;
};

const factorOf = (raw: string, label: string) => {
  const text = String(raw ?? '')
    .trim()
    .replace(',', '.');
  if (!/^\d+(\.\d{1,6})?$/.test(text) || Number(text) <= 0) {
    throw new BadRequestException(
      `«${label}»: faktori duhet të jetë numër mbi zero.`,
    );
  }
  return new Prisma.Decimal(text);
};

// "Recetat": one card per recipe. A recipe is used only after "Konfirmo
// recetën"; then it is the one active recipe for its project and roof type.
// Editing a confirmed recipe makes a new, unconfirmed one (replacesId); the
// old one stays in use until the new one is confirmed. Offers keep their
// own copy of the lines, so a recipe change never moves an old offer.
@Injectable()
export class OfertatRecipesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: OfertatLimitsService,
  ) {}

  async list() {
    const [recipes, groups, settings] = await Promise.all([
      this.prisma.offerRecipe.findMany({
        include,
        orderBy: [{ projectType: 'asc' }, { roofType: 'asc' }, { id: 'desc' }],
      }),
      this.prisma.costGroup.findMany({
        orderBy: [{ sort: 'asc' }, { id: 'asc' }],
      }),
      this.limits.settings(),
    ]);
    const productIds = [
      ...new Set(
        recipes
          .flatMap((r) => r.lines.map((l) => l.productId))
          .filter((x): x is number => !!x),
      ),
    ];
    const userIds = [
      ...new Set(
        recipes
          .flatMap((r) => [r.confirmedById, r.createdById])
          .filter((x): x is number => !!x),
      ),
    ];
    const [products, users, services, options] = await Promise.all([
      this.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true, sku: true },
      }),
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, fullName: true },
      }),
      this.services(),
      this.prisma.product.findMany({
        select: { id: true, name: true, sku: true, category: true },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
    ]);
    const product = new Map(products.map((p) => [p.id, p]));
    const user = new Map(users.map((u) => [u.id, u.fullName]));
    const service = new Map(services.map((s) => [s.key, s.label]));
    const group = new Map(groups.map((g) => [g.key, g.label]));
    const roof = new Map(settings.roofTypes.map((r) => [r.key, r.label]));
    const mount = new Map(settings.mountTypes.map((m) => [m.key, m.label]));

    return {
      recipes: recipes.map((r) => ({
        id: r.id,
        name: r.name,
        projectType: r.projectType,
        roofType: r.roofType,
        roofLabel: r.roofType ? (roof.get(r.roofType) ?? r.roofType) : null,
        mountType: r.mountType,
        mountLabel: r.mountType
          ? (mount.get(r.mountType) ?? r.mountType)
          : null,
        reserveBp: r.reserveBp,
        active: r.active,
        confirmed: r.confirmedAt
          ? { at: r.confirmedAt, by: user.get(r.confirmedById ?? 0) ?? '—' }
          : null,
        replacesId: r.replacesId,
        isDemo: r.isDemo,
        createdBy: user.get(r.createdById ?? 0) ?? null,
        createdAt: r.createdAt,
        lines: r.lines.map((l) => ({
          id: l.id,
          key: l.key,
          costGroupKey: l.costGroupKey,
          groupLabel: group.get(l.costGroupKey) ?? l.costGroupKey,
          label: l.label,
          productId: l.productId,
          serviceKey: l.serviceKey,
          item: l.productId
            ? (product.get(l.productId)?.name ?? `#${l.productId}`)
            : (service.get(l.serviceKey ?? '') ?? l.serviceKey),
          basis: l.basis,
          basisLabel: BASIS_LABELS[l.basis],
          factor: l.factor.toString(),
          unit: l.unit,
          leadTimeWeeks: l.leadTimeWeeks,
        })),
      })),
      options: {
        costGroups: groups
          .filter((g) => g.active)
          .map((g) => ({ key: g.key, label: g.label })),
        roofTypes: settings.roofTypes,
        mountTypes: settings.mountTypes,
        products: options,
        services,
        basisLabels: BASIS_LABELS,
      },
    };
  }

  /** Services known from the cost prices (rows without a product). */
  private async services() {
    const rows = await this.prisma.productCostPrice.findMany({
      where: { serviceKey: { not: null } },
      orderBy: [{ costDate: 'desc' }, { id: 'desc' }],
      select: { serviceKey: true, label: true, unit: true },
    });
    const seen = new Map<
      string,
      { key: string; label: string; unit: string }
    >();
    for (const r of rows) {
      if (r.serviceKey && !seen.has(r.serviceKey)) {
        seen.set(r.serviceKey, {
          key: r.serviceKey,
          label: r.label ?? r.serviceKey,
          unit: r.unit,
        });
      }
    }
    return [...seen.values()];
  }

  /** The confirmed, active recipe for a project; null when none. */
  async activeFor(
    type: OfferProjectType,
    roofType: string | null,
    tx: Tx = this.prisma,
  ) {
    const exact = await tx.offerRecipe.findFirst({
      where: {
        projectType: type,
        roofType,
        active: true,
        confirmedAt: { not: null },
      },
      include,
      orderBy: { confirmedAt: 'desc' },
    });
    if (exact || roofType === null) return exact;
    // A recipe without a roof type covers every roof of its project type.
    return tx.offerRecipe.findFirst({
      where: {
        projectType: type,
        roofType: null,
        active: true,
        confirmedAt: { not: null },
      },
      include,
      orderBy: { confirmedAt: 'desc' },
    });
  }

  private async validate(body: RecipeBody, tx: Tx) {
    const name = (body.name ?? '').trim();
    if (!name) throw new BadRequestException('Receta ka nevojë për një emër.');
    if (body.projectType !== 'KULM' && body.projectType !== 'TOKE') {
      throw new BadRequestException('Lloji i projektit nuk vlen.');
    }
    const settings = await this.limits.settings(tx);
    const roofType = body.roofType?.trim() || null;
    const mountType = body.mountType?.trim() || null;
    if (roofType && body.projectType === 'TOKE') {
      throw new BadRequestException('Një recetë për tokë nuk ka lloj kulmi.');
    }
    if (roofType && !settings.roofTypes.some((r) => r.key === roofType)) {
      throw new BadRequestException(
        `Lloji i kulmit «${roofType}» nuk është në listë.`,
      );
    }
    if (mountType && !settings.mountTypes.some((m) => m.key === mountType)) {
      throw new BadRequestException(
        `Montimi «${mountType}» nuk është në listë.`,
      );
    }
    const reserveBp = bpOf(body.reservePct);
    if (!Array.isArray(body.lines) || !body.lines.length) {
      throw new BadRequestException(
        'Receta ka nevojë për të paktën një rresht.',
      );
    }
    const groups = new Set(
      (
        await tx.costGroup.findMany({
          where: { active: true },
          select: { key: true },
        })
      ).map((g) => g.key),
    );
    const productIds = body.lines
      .map((l) => l.productId)
      .filter((x): x is number => !!x);
    const known = new Set(
      (
        await tx.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true },
        })
      ).map((p) => p.id),
    );
    const services = new Set((await this.services()).map((s) => s.key));
    const lines = body.lines.map((l, i) => {
      const label = (l.label ?? '').trim();
      if (!label)
        throw new BadRequestException(
          `Rreshti ${i + 1} ka nevojë për një emër.`,
        );
      if (!groups.has(l.costGroupKey)) {
        throw new BadRequestException(`«${label}»: grupi i kostos nuk vlen.`);
      }
      const productId = l.productId ?? null;
      const serviceKey = l.serviceKey?.trim() || null;
      if ((productId === null) === (serviceKey === null)) {
        throw new BadRequestException(
          `«${label}»: zgjidh një artikull ose një shërbim.`,
        );
      }
      if (productId !== null && !known.has(productId)) {
        throw new BadRequestException(`«${label}»: produkti nuk u gjet.`);
      }
      if (serviceKey !== null && !services.has(serviceKey)) {
        throw new BadRequestException(
          `«${label}»: shërbimi «${serviceKey}» nuk ka kosto te Katalogu.`,
        );
      }
      if (!Object.keys(BASIS_LABELS).includes(l.basis)) {
        throw new BadRequestException(`«${label}»: baza nuk vlen.`);
      }
      const unit = (l.unit ?? '').trim();
      if (!unit) throw new BadRequestException(`«${label}»: njësia mungon.`);
      const lead = l.leadTimeWeeks ?? null;
      if (
        lead !== null &&
        (!Number.isInteger(lead) || lead < 0 || lead > 104)
      ) {
        throw new BadRequestException(`«${label}»: afati i porosisë nuk vlen.`);
      }
      return {
        sort: (i + 1) * 10,
        key: `l${i + 1}`,
        costGroupKey: l.costGroupKey,
        label,
        productId,
        serviceKey,
        basis: l.basis,
        factor: factorOf(l.factor, label),
        unit,
        leadTimeWeeks: lead,
      };
    });
    return {
      name,
      projectType: body.projectType,
      roofType,
      mountType,
      reserveBp,
      lines,
    };
  }

  private canEdit(ctx: OfertatContext) {
    if (!ctx.can.editCatalog)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
  }

  async create(
    ctx: OfertatContext,
    body: RecipeBody,
    replacesId: number | null = null,
  ) {
    this.canEdit(ctx);
    return this.prisma.$transaction(async (tx) => {
      const v = await this.validate(body, tx);
      const r = await tx.offerRecipe.create({
        data: {
          name: v.name,
          projectType: v.projectType,
          roofType: v.roofType,
          mountType: v.mountType,
          reserveBp: v.reserveBp,
          active: false,
          replacesId,
          createdById: ctx.user.id,
          lines: { create: v.lines },
        },
      });
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: 'recipes',
          text: replacesId
            ? `Receta «${v.name}» u ndryshua (e re nga #${replacesId}), pret konfirmimin`
            : `U shtua receta «${v.name}» për ${TYPE_LABEL[v.projectType]}, pret konfirmimin`,
          reason: 'Recetat',
        },
      });
      return { id: r.id };
    }, OFERTAT_TX);
  }

  /**
   * An unconfirmed recipe is changed in place; a confirmed one gets a new,
   * unconfirmed copy with the change (the old one stays in use).
   */
  async update(ctx: OfertatContext, id: number, body: RecipeBody) {
    this.canEdit(ctx);
    const cur = await this.prisma.offerRecipe.findUnique({ where: { id } });
    if (!cur) throw new NotFoundException('Receta nuk u gjet.');
    if (cur.confirmedAt) {
      const draft = await this.prisma.offerRecipe.findFirst({
        where: { replacesId: id, confirmedAt: null },
      });
      if (draft) {
        throw new BadRequestException(
          `Kjo recetë ka tashmë një ndryshim që pret konfirmimin (#${draft.id}).`,
        );
      }
      return this.create(ctx, body, id);
    }
    return this.prisma.$transaction(async (tx) => {
      const v = await this.validate(body, tx);
      await tx.offerRecipeLine.deleteMany({ where: { recipeId: id } });
      await tx.offerRecipe.update({
        where: { id },
        data: {
          name: v.name,
          projectType: v.projectType,
          roofType: v.roofType,
          mountType: v.mountType,
          reserveBp: v.reserveBp,
          lines: { create: v.lines },
        },
      });
      return { id };
    }, OFERTAT_TX);
  }

  /**
   * "Konfirmo recetën": this one becomes the active recipe for its project
   * and roof type; the one it replaced and any other stop being used.
   */
  async confirm(ctx: OfertatContext, id: number) {
    this.canEdit(ctx);
    return this.prisma.$transaction(async (tx) => {
      const r: RecipeRow | null = await tx.offerRecipe.findUnique({
        where: { id },
        include,
      });
      if (!r) throw new NotFoundException('Receta nuk u gjet.');
      if (r.confirmedAt) return { id, confirmedAt: r.confirmedAt };
      if (!r.lines.length)
        throw new BadRequestException('Receta nuk ka rreshta.');
      const others = await tx.offerRecipe.findMany({
        where: {
          id: { not: id },
          projectType: r.projectType,
          roofType: r.roofType,
          active: true,
        },
        select: { id: true },
      });
      const ids = [
        ...new Set([
          ...others.map((o) => o.id),
          ...(r.replacesId ? [r.replacesId] : []),
        ]),
      ];
      if (ids.length) {
        await tx.offerRecipe.updateMany({
          where: { id: { in: ids } },
          data: { active: false },
        });
      }
      const done = await tx.offerRecipe.update({
        where: { id },
        data: {
          active: true,
          confirmedById: ctx.user.id,
          confirmedAt: new Date(),
        },
      });
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: 'recipes',
          text: `Receta «${r.name}» u konfirmua${ids.length ? ` (zëvendëson #${ids.join(', #')})` : ''}`,
          reason: 'Konfirmo recetën',
        },
      });
      return { id, confirmedAt: done.confirmedAt };
    }, OFERTAT_TX);
  }
}
