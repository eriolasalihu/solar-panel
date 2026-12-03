import { OFERTAT_TX } from './ofertat-tx';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  CostRequirement,
  GuardEffect,
  GuardRule,
  GuardScope,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { OFERTAT_NO_PERMISSION, ROLE_ROWS } from './ofertat-access';
import { OfertatContext } from './ofertat.guard';
import {
  currentRules,
  DEFAULT_SETTINGS,
  EFFECT_LABELS,
  LIMIT_DEFS,
  limitDef,
  limitsFor,
  OfertatSettings,
  SETTING_KEYS,
  settingsFrom,
} from './ofertat-limits';
import {
  DOCUMENT_LABELS,
  GuardLimits,
  ProjectType,
} from './shared/ofertat-engine';
import { Q } from './shared/ofertat-exact';
import { fmtEur } from './shared/ofertat-format';

type Tx = Prisma.TransactionClient | PrismaService;

/** One limit change sent by "Ruaj kufijtë". */
export interface RuleChange {
  key: string;
  scope: GuardScope;
  min?: string | null;
  max?: string | null;
  effect?: GuardEffect | null;
  active?: boolean;
}

/** Settings each tab may change. */
const COMMERCIAL_SETTINGS: (keyof OfertatSettings)[] = [
  'standardMarginBp',
  'level1AboveCents',
  'level2AboveCents',
  'answerWorkingDays',
  'costMoveToleranceBp',
  'estimateEffect',
  'vatBp',
  'paymentPlans',
  'paymentTriggers',
  'validityDays',
  'deliveryWeeks',
  'workmanshipWarrantyYears',
  'defaultInclusions',
  'defaultExclusionsKulm',
  'defaultExclusionsToke',
];
const TECHNICAL_SETTINGS: (keyof OfertatSettings)[] = [
  'requiredDocuments',
  'panelsPerStringRange',
  'roofTypes',
  'mountTypes',
];

const SCOPE_WORD: Record<GuardScope, string> = {
  KULM: 'për kulm',
  TOKE: 'për tokë',
  ALL: '',
};

const fmtLimit = (v: Prisma.Decimal | null, unit: string) => {
  if (v === null) return 'pa kufi';
  const text = Q.of(v.toString())
    .toFixed(3)
    .replace(/\.?0+$/, '');
  return unit === '%' ? `${text}%` : unit ? `${text} ${unit}` : text;
};

const decOrNull = (x: string | null | undefined) => {
  if (x === null || x === undefined || String(x).trim() === '') return null;
  const text = String(x).trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    throw new BadRequestException(`Vlera «${x}» nuk është numër`);
  }
  return new Prisma.Decimal(text);
};

const sameDec = (a: Prisma.Decimal | null, b: Prisma.Decimal | null) =>
  a === null || b === null ? a === b : a.equals(b);

// "Kufijtë e rojës": the limits in force, their change with a reason (a
// change adds rows; old rows stay, rule A-2), the settings, the cost
// groups and the mount table, and the trail of every change.
@Injectable()
export class OfertatLimitsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- reading ----------

  async settings(tx: Tx = this.prisma): Promise<OfertatSettings> {
    return settingsFrom(await tx.guardSetting.findMany());
  }

  async rules(tx: Tx = this.prisma): Promise<GuardRule[]> {
    return currentRules(await tx.guardRule.findMany());
  }

  /** The engine's limits for a project type, as in force now. */
  async limits(type: ProjectType, tx: Tx = this.prisma): Promise<GuardLimits> {
    const [rules, settings] = await Promise.all([
      this.rules(tx),
      this.settings(tx),
    ]);
    return limitsFor(rules, settings, type);
  }

  /** Everything both limit tabs show. */
  async view(ctx: OfertatContext) {
    const [rules, settings, groups, matrix, last] = await Promise.all([
      this.rules(),
      this.settings(),
      this.prisma.costGroup.findMany({
        orderBy: [{ sort: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.mountRoofMatrix.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.guardChange.findMany({ orderBy: { id: 'desc' }, take: 5 }),
    ]);
    const people = await this.names(last.map((c) => c.byId));
    const cell = (key: string, scope: GuardScope) => {
      const r = rules.find((x) => x.checkKey === key && x.scope === scope);
      return r
        ? {
            ruleId: r.id,
            min: r.limitMin?.toString() ?? null,
            max: r.limitMax?.toString() ?? null,
            effect: r.effect,
            active: r.active,
            validFrom: r.validFrom,
          }
        : null;
    };
    return {
      rows: LIMIT_DEFS.map((d) => ({
        key: d.key,
        check: d.check,
        label: d.label,
        note: d.note ?? null,
        tab: d.tab,
        perType: d.perType,
        fields: d.fields,
        unit: d.unit,
        effects: d.effects,
        kulm: d.perType ? cell(d.key, 'KULM') : null,
        toke: d.perType ? cell(d.key, 'TOKE') : null,
        all: d.perType ? null : cell(d.key, 'ALL'),
      })),
      effectLabels: EFFECT_LABELS,
      settings,
      documentLabels: DOCUMENT_LABELS,
      costGroups: groups.map((g) => ({
        id: g.id,
        key: g.key,
        label: g.label,
        requiredKulm: g.requiredKulm,
        requiredToke: g.requiredToke,
        bucket: g.bucket,
        financaCategoryKey: g.financaCategoryKey,
        active: g.active,
      })),
      mountMatrix: matrix.map((m) => ({
        mountType: m.mountType,
        roofType: m.roofType,
        allowed: m.allowed,
      })),
      roles: ROLE_ROWS,
      changes: last.map((c) => ({
        at: c.at,
        by: people.get(c.byId) ?? '—',
        area: c.area,
        text: c.text,
        reason: c.reason,
      })),
      can: {
        editCommercial: ctx.can.editCommercialLimits,
        editTechnical: ctx.can.editTechnicalLimits,
        editBlocking: ctx.can.editBlockingEffects,
      },
    };
  }

  private async names(ids: number[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, fullName: true },
    });
    return new Map(users.map((u) => [u.id, u.fullName]));
  }

  // ---------- saving ----------

  /**
   * "Ruaj kufijtë" / "Ruaj kontrollet": each changed limit adds a new row
   * (the current one with the change), each changed setting is written,
   * and one trail entry says what changed and why.
   */
  async save(
    ctx: OfertatContext,
    body: {
      reason: string;
      rules?: RuleChange[];
      settings?: Partial<OfertatSettings>;
    },
  ) {
    const reason = (body.reason ?? '').trim();
    if (reason.length < 3) {
      throw new BadRequestException('Shkruaj arsyen e ndryshimit.');
    }
    return this.prisma.$transaction(async (tx) => {
      const rules = await this.rules(tx);
      const lines: string[] = [];
      const now = new Date();

      for (const change of body.rules ?? []) {
        const def = limitDef(change.key);
        if (!def)
          throw new BadRequestException(`Kufi i panjohur: ${change.key}`);
        const scopeOk = def.perType
          ? change.scope === 'KULM' || change.scope === 'TOKE'
          : change.scope === 'ALL';
        if (!scopeOk) {
          throw new BadRequestException(
            `${def.label}: lloji i projektit nuk vlen.`,
          );
        }
        const canTab =
          def.tab === 'commercial'
            ? ctx.can.editCommercialLimits
            : ctx.can.editTechnicalLimits;
        if (!canTab) throw new ForbiddenException(OFERTAT_NO_PERMISSION);

        const cur = rules.find(
          (r) => r.checkKey === change.key && r.scope === change.scope,
        );
        const min =
          change.min === undefined
            ? (cur?.limitMin ?? null)
            : decOrNull(change.min);
        const max =
          change.max === undefined
            ? (cur?.limitMax ?? null)
            : decOrNull(change.max);
        const effect =
          change.effect === undefined ? (cur?.effect ?? null) : change.effect;
        const active = change.active ?? cur?.active ?? true;

        if (effect && !def.effects.includes(effect) && effect !== cur?.effect) {
          throw new BadRequestException(`${def.label}: kjo pasojë nuk vlen.`);
        }
        const touchesBlock =
          effect !== (cur?.effect ?? null) &&
          (effect === 'BLOCK' || cur?.effect === 'BLOCK');
        if (touchesBlock && !ctx.can.editBlockingEffects) {
          throw new ForbiddenException(
            'Kalimi mes «Kërkon miratim» dhe «Bllokon» kërkon një pronar.',
          );
        }
        if (min && max && min.greaterThan(max)) {
          throw new BadRequestException(
            `${def.label}: «nga» është mbi «deri».`,
          );
        }
        const negativeOk = def.unit === '°C';
        if (
          !negativeOk &&
          ((min && min.isNegative()) || (max && max.isNegative()))
        ) {
          throw new BadRequestException(
            `${def.label}: vlera nuk mund të jetë negative.`,
          );
        }
        if (
          def.unit === '%' &&
          ((min && min.greaterThan(100)) || (max && max.greaterThan(100)))
        ) {
          throw new BadRequestException(`${def.label}: përqindja kalon 100%.`);
        }

        const unchanged =
          cur &&
          sameDec(cur.limitMin, min) &&
          sameDec(cur.limitMax, max) &&
          cur.effect === effect &&
          cur.active === active;
        if (unchanged) continue;

        await tx.guardRule.create({
          data: {
            checkKey: change.key,
            scope: change.scope,
            limitMin: min,
            limitMax: max,
            unit: def.unit,
            effect,
            active,
            validFrom: now,
            setById: ctx.user.id,
            changeReason: reason,
          },
        });
        const where = SCOPE_WORD[change.scope]
          ? ` ${SCOPE_WORD[change.scope]}`
          : '';
        const parts: string[] = [];
        if (
          !cur ||
          !sameDec(cur.limitMin, min) ||
          !sameDec(cur.limitMax, max)
        ) {
          const was =
            def.fields === 'range'
              ? `${fmtLimit(cur?.limitMin ?? null, def.unit)}–${fmtLimit(cur?.limitMax ?? null, def.unit)}`
              : fmtLimit(
                  def.fields === 'max'
                    ? (cur?.limitMax ?? null)
                    : (cur?.limitMin ?? null),
                  def.unit,
                );
          const now2 =
            def.fields === 'range'
              ? `${fmtLimit(min, def.unit)}–${fmtLimit(max, def.unit)}`
              : fmtLimit(def.fields === 'max' ? max : min, def.unit);
          parts.push(`${was} → ${now2}`);
        }
        if (cur?.effect !== effect && effect) {
          parts.push(`pasoja: ${EFFECT_LABELS[effect]}`);
        }
        if ((cur?.active ?? true) !== active) {
          parts.push(active ? 'u ndez' : 'u fik');
        }
        lines.push(`${def.label}${where}: ${parts.join(', ')}`);
      }

      const settings = await this.settings(tx);
      for (const [field, value] of Object.entries(body.settings ?? {})) {
        const name = field as keyof OfertatSettings;
        if (!(name in SETTING_KEYS)) {
          throw new BadRequestException(`Cilësim i panjohur: ${field}`);
        }
        const allowed = COMMERCIAL_SETTINGS.includes(name)
          ? ctx.can.editCommercialLimits
          : TECHNICAL_SETTINGS.includes(name)
            ? ctx.can.editTechnicalLimits
            : false;
        if (!allowed) throw new ForbiddenException(OFERTAT_NO_PERMISSION);
        validateSetting(name, value);
        if (JSON.stringify(settings[name]) === JSON.stringify(value)) continue;
        await tx.guardSetting.upsert({
          where: { key: SETTING_KEYS[name] },
          create: {
            key: SETTING_KEYS[name],
            value: value as Prisma.InputJsonValue,
            updatedById: ctx.user.id,
          },
          update: {
            value: value as Prisma.InputJsonValue,
            updatedById: ctx.user.id,
          },
        });
        lines.push(settingLine(name, settings[name], value));
      }

      if (lines.length === 0) {
        throw new BadRequestException('Asnjë ndryshim për të ruajtur.');
      }
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: body.rules?.length ? 'limits' : 'settings',
          text: lines.join(' · '),
          reason,
          data: JSON.parse(
            JSON.stringify({
              rules: body.rules ?? [],
              settings: body.settings ?? {},
            }),
          ) as Prisma.InputJsonObject,
        },
      });
      return { changed: lines };
    }, OFERTAT_TX);
  }

  /** The cost groups table ("Grupet e detyrueshme të kostos", "Shto grup"). */
  async saveCostGroups(
    ctx: OfertatContext,
    body: {
      reason: string;
      groups: {
        key?: string;
        label: string;
        requiredKulm: CostRequirement;
        requiredToke: CostRequirement;
        bucket?: string;
        financaCategoryKey?: string | null;
        active?: boolean;
      }[];
    },
  ) {
    if (!ctx.can.editTechnicalLimits)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    const reason = (body.reason ?? '').trim();
    if (reason.length < 3)
      throw new BadRequestException('Shkruaj arsyen e ndryshimit.');
    const WORD: Record<CostRequirement, string> = {
      DUHET: 'Duhet',
      SIPAS_RASTIT: 'Sipas rastit',
      JO: '–',
    };
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.costGroup.findMany();
      const lines: string[] = [];
      let sort = Math.max(0, ...existing.map((g) => g.sort));
      for (const g of body.groups) {
        const label = g.label.trim();
        if (!label)
          throw new BadRequestException('Grupi ka nevojë për një emër.');
        const bucket = g.bucket ?? 'punet';
        if (!['pajisjet', 'konstruksioni', 'punet'].includes(bucket)) {
          throw new BadRequestException(
            `Grupi «${label}»: kategoria nuk vlen.`,
          );
        }
        const cur = g.key ? existing.find((e) => e.key === g.key) : undefined;
        if (g.key && !cur)
          throw new BadRequestException(`Grup i panjohur: ${g.key}`);
        if (!cur) {
          const key = slug(label);
          if (existing.some((e) => e.key === key)) {
            throw new BadRequestException(`Grupi «${label}» ekziston.`);
          }
          sort += 10;
          await tx.costGroup.create({
            data: {
              key,
              label,
              requiredKulm: g.requiredKulm,
              requiredToke: g.requiredToke,
              bucket,
              financaCategoryKey: g.financaCategoryKey ?? null,
              sort,
              updatedById: ctx.user.id,
            },
          });
          lines.push(
            `U shtua grupi ${label}: kulm ${WORD[g.requiredKulm]}, tokë ${WORD[g.requiredToke]}`,
          );
          continue;
        }
        const next = {
          label,
          requiredKulm: g.requiredKulm,
          requiredToke: g.requiredToke,
          bucket,
          financaCategoryKey:
            g.financaCategoryKey === undefined
              ? cur.financaCategoryKey
              : g.financaCategoryKey,
          active: g.active ?? cur.active,
        };
        const diffs: string[] = [];
        if (next.label !== cur.label) diffs.push(`emri «${next.label}»`);
        if (next.requiredKulm !== cur.requiredKulm)
          diffs.push(
            `kulm ${WORD[cur.requiredKulm]} → ${WORD[next.requiredKulm]}`,
          );
        if (next.requiredToke !== cur.requiredToke)
          diffs.push(
            `tokë ${WORD[cur.requiredToke]} → ${WORD[next.requiredToke]}`,
          );
        if (next.bucket !== cur.bucket) diffs.push(`kategoria ${next.bucket}`);
        if (next.financaCategoryKey !== cur.financaCategoryKey)
          diffs.push('kategoria në Financa');
        if (next.active !== cur.active)
          diffs.push(next.active ? 'u ndez' : 'u fik');
        if (!diffs.length) continue;
        await tx.costGroup.update({
          where: { id: cur.id },
          data: { ...next, updatedById: ctx.user.id },
        });
        lines.push(`${cur.label}: ${diffs.join(', ')}`);
      }
      if (!lines.length)
        throw new BadRequestException('Asnjë ndryshim për të ruajtur.');
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: 'cost_groups',
          text: lines.join(' · '),
          reason,
        },
      });
      return { changed: lines };
    }, OFERTAT_TX);
  }

  /** The mount/roof table of check C8. */
  async saveMountMatrix(
    ctx: OfertatContext,
    body: {
      reason: string;
      rows: { mountType: string; roofType: string; allowed: boolean }[];
    },
  ) {
    if (!ctx.can.editTechnicalLimits)
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    const reason = (body.reason ?? '').trim();
    if (reason.length < 3)
      throw new BadRequestException('Shkruaj arsyen e ndryshimit.');
    const settings = await this.settings();
    const mounts = new Set(settings.mountTypes.map((m) => m.key));
    const roofs = new Set(settings.roofTypes.map((r) => r.key));
    return this.prisma.$transaction(async (tx) => {
      const lines: string[] = [];
      for (const row of body.rows) {
        if (!mounts.has(row.mountType) || !roofs.has(row.roofType)) {
          throw new BadRequestException(
            `Montimi «${row.mountType}» ose kulmi «${row.roofType}» nuk është në listë.`,
          );
        }
        const cur = await tx.mountRoofMatrix.findUnique({
          where: {
            mountType_roofType: {
              mountType: row.mountType,
              roofType: row.roofType,
            },
          },
        });
        if (cur?.allowed === row.allowed) continue;
        await tx.mountRoofMatrix.upsert({
          where: {
            mountType_roofType: {
              mountType: row.mountType,
              roofType: row.roofType,
            },
          },
          create: { ...row, updatedById: ctx.user.id },
          update: { allowed: row.allowed, updatedById: ctx.user.id },
        });
        lines.push(
          `${row.mountType} · ${row.roofType}: ${row.allowed ? 'përputhet' : 'nuk përputhet'}`,
        );
      }
      if (!lines.length)
        throw new BadRequestException('Asnjë ndryshim për të ruajtur.');
      await tx.guardChange.create({
        data: {
          byId: ctx.user.id,
          area: 'mount_matrix',
          text: lines.join(' · '),
          reason,
        },
      });
      return { changed: lines };
    }, OFERTAT_TX);
  }
}

const slug = (label: string) =>
  label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40) || 'grup';

const SETTING_LABELS: Partial<Record<keyof OfertatSettings, string>> = {
  standardMarginBp: 'Marzha standarde',
  level1AboveCents: 'Vlera pa pronar, deri',
  level2AboveCents: 'Të dy pronarët, mbi',
  answerWorkingDays: 'Afati i përgjigjes',
  estimateEffect: 'Kosto e vlerësuar në ofertë',
  requiredDocuments: 'Dokumentet para ofertës së prerë',
};

function settingLine(name: keyof OfertatSettings, was: unknown, now: unknown) {
  const label = SETTING_LABELS[name] ?? SETTING_KEYS[name];
  const show = (v: unknown) => {
    if (name === 'level1AboveCents' || name === 'level2AboveCents')
      return fmtEur(Number(v), 0);
    if (name === 'standardMarginBp') return `${Number(v) / 100}%`;
    if (name === 'answerWorkingDays') return `${String(v)} ditë pune`;
    if (name === 'estimateEffect')
      return v === 'warn' ? 'Vetëm vërejtje' : 'Pa vërejtje';
    return typeof v === 'object' ? 'ndryshuar' : String(v);
  };
  return `${label}: ${show(was)} → ${show(now)}`;
}

function validateSetting(name: keyof OfertatSettings, value: unknown) {
  const bad = (what: string) => {
    throw new BadRequestException(`${SETTING_LABELS[name] ?? name}: ${what}`);
  };
  const whole = (v: unknown, min = 0) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min;
  switch (name) {
    case 'standardMarginBp':
    case 'vatBp':
    case 'costMoveToleranceBp':
      if (!whole(value) || (value as number) > 9900) bad('vlerë e pavlefshme');
      return;
    case 'level1AboveCents':
    case 'level2AboveCents':
    case 'answerWorkingDays':
    case 'validityDays':
    case 'workmanshipWarrantyYears':
      if (!whole(value)) bad('vlerë e pavlefshme');
      return;
    case 'estimateEffect':
      if (value !== 'none' && value !== 'warn') bad('vlerë e pavlefshme');
      return;
    case 'requiredDocuments': {
      const v = value as Record<string, unknown>;
      const kinds = Object.keys(DOCUMENT_LABELS);
      for (const type of ['kulm', 'toke']) {
        const list = v?.[type];
        if (
          !Array.isArray(list) ||
          list.some((k) => !kinds.includes(k as string))
        ) {
          bad('listë e pavlefshme');
        }
      }
      return;
    }
    case 'paymentPlans': {
      const plans = value as { key: string; shares: number[] }[];
      if (!Array.isArray(plans) || !plans.length) bad('listë e pavlefshme');
      for (const p of plans) {
        if (
          !Array.isArray(p.shares) ||
          p.shares.reduce((a, b) => a + b, 0) !== 10_000
        ) {
          bad('këstet duhet të bëjnë 100%');
        }
      }
      return;
    }
    default:
      if (value === undefined || value === null) bad('vlerë e pavlefshme');
  }
}

/** Kept for the spec's defaults list in one place (tests). */
export const SPEC_DEFAULT_SETTINGS = DEFAULT_SETTINGS;
