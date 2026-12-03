import { OFERTAT_TX } from './ofertat-tx';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DealOutcome,
  GuardRoute,
  GuardTrigger,
  OfferApprovalDecision,
  OfferClientAnswerKind,
  OfferDocumentKind,
  OfferRefusalReason,
  OfferStatus,
  Prisma,
  ProjectFileKind,
  ProjectStage,
} from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { addWorkingDays, kosovoDay } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { NotificationsService } from '../notifications/notifications.service';
import { logActivity, ProjectsService } from '../projects/projects.service';
import { OfertatCatalogService } from './ofertat-catalog.service';
import { OfertatLimitsService } from './ofertat-limits.service';
import {
  COST_TO_ENGINE,
  day,
  draftOf,
  EDITABLE,
  LOCKED,
  OfertatOffersService,
  OfferRow,
  runText,
  STATUS_LABELS,
  TYPE_LABELS,
  versionInclude,
  VersionRow,
} from './ofertat-offers.service';
import { buildOfferPdf, OfferPdfInput, offerPdfName } from './ofertat-pdf';
import { OfertatContext } from './ofertat.guard';
import {
  CHECK_TITLES,
  CheckKey,
  CheckResult,
  DocumentKind,
  Evaluation,
  GuardLimits,
  Route,
} from './shared/ofertat-engine';
import { Q } from './shared/ofertat-exact';
import {
  addDays,
  fmtBpLimit,
  fmtDate,
  fmtEur,
  fmtEurPerWp,
  fmtShare,
} from './shared/ofertat-format';
import {
  evaluateDraft,
  OfferContext,
  OfferDraft,
} from './shared/ofertat-offer';

type Tx = Prisma.TransactionClient;

/** One row of "Versionet" (8.9). */
export interface VersionView {
  id: number;
  versionNo: number;
  date: string | null;
  priceText: string | null;
  perWpText: string | null;
  marginText: string | null;
  roja: string;
  route: Route | null;
  state: string;
  current: boolean;
}

/** One request in "Pret nga ti". */
export interface WaitingOffer {
  approvalId: number;
  offerId: number;
  projectId: number | null;
  number: string;
  versionNo: number;
  title: string;
  from: string;
  askedAt: Date;
  late: boolean;
  waitingText: string;
  clientExpectsBy: string | null;
}

/** The written condition when a required document is missing (8.6). */
export const DOC_CONDITIONS: Record<DocumentKind, string> = {
  statics_report:
    'çmimi vlen nëse raporti statik e konfirmon mbajtjen e kulmit.',
  grid_consent: 'çmimi vlen nëse pëlqimi për kyçje jepet për fuqinë e ofertës.',
  soil_study: 'çmimi vlen nëse studimi gjeoteknik e konfirmon themelimin.',
};

export const DECISION_TEXT: Record<OfferApprovalDecision, string> = {
  APPROVED_EXCEPTION: 'e miratoi si përjashtim',
  APPROVED_CONDITION: 'e miratoi me kusht',
  RETURNED: 'e ktheu për ndryshim',
};

export const REFUSAL_LABELS: Record<OfferRefusalReason, string> = {
  CMIMI: 'çmimi',
  AFATI: 'afati',
  KONKURRENTI: 'konkurrenti',
  PROJEKTI_U_ANULUA: 'projekti u anulua',
  TJETER: 'tjetër',
};

const ROUTE_OF: Record<GuardRoute, Route> = {
  SHKALLA_0: 'shkalla_0',
  SHKALLA_1: 'shkalla_1',
  SHKALLA_2: 'shkalla_2',
  BLLOKUAR: 'bllokuar',
};

/** Offers past their end date become E_SKADUAR from these (7.5). */
const EXPIRING: OfferStatus[] = [
  OfferStatus.PRET_MIRATIM,
  OfferStatus.E_MIRATUAR,
  OfferStatus.E_DERGUAR,
];

const first = (name: string) => name.split(' ')[0];
const bad = (m: string) => new BadRequestException(m);
const text = (raw: unknown, max: number, what: string) => {
  const t = typeof raw === 'string' ? raw.trim() : '';
  if (!t) throw bad(`Shkruaj ${what}.`);
  if (t.length > max) throw bad(`${what} është shumë i gjatë.`);
  return t;
};
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isoOrNull = (raw: unknown, what: string) => {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw !== 'string' || !ISO.test(raw))
    throw bad(`${what} nuk është datë.`);
  return raw;
};
const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** One offer at a time: decisions, sending and the PDF never interleave. */
const lockOffer = (tx: Tx, id: number) =>
  tx.$queryRaw`SELECT 1 AS ok FROM pg_advisory_xact_lock(hashtext(${`ofertat-offer-${id}`}))`;

@Injectable()
export class OfertatWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly offers: OfertatOffersService,
    private readonly limitsService: OfertatLimitsService,
    private readonly catalog: OfertatCatalogService,
    private readonly notifications: NotificationsService,
    private readonly projects: ProjectsService,
    private readonly files: ProjectFilesStorage,
  ) {}

  // ---------- shared pieces ----------

  private async lastRun(tx: Tx | PrismaService, versionId: number) {
    return tx.guardRun.findFirst({
      where: { versionId },
      orderBy: [{ ranAt: 'desc' }, { id: 'desc' }],
      include: { results: true },
    });
  }

  /**
   * The version as judged when it was locked: its draft, today's context
   * but the limits of its last stored run (an approved version keeps the
   * limits of its approval day, 7.4).
   */
  private async judged(
    tx: Tx | PrismaService,
    offer: OfferRow,
    version: VersionRow,
  ) {
    const d = draftOf(offer, version);
    const c = await this.offers.contextOf(offer.id, d, tx);
    const run = version.lockedAt ? await this.lastRun(tx, version.id) : null;
    const ctx: OfferContext = run
      ? { ...c, limits: run.rulesSnapshot as unknown as GuardLimits }
      : c;
    return { d, c: ctx, e: evaluateDraft(d, ctx), run };
  }

  private async ownerIds() {
    return (await this.offers.owners()).map((o) => o.id);
  }

  private async userName(id: number | null | undefined) {
    if (!id) return '—';
    return (await this.offers.names([id])).get(id) ?? '—';
  }

  /** Approvals of a version, with the owners' names. */
  private async approvalsOf(tx: Tx | PrismaService, versionId: number) {
    return tx.offerApproval.findMany({
      where: { versionId },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * The next version as a copy (7.2). Returned offers get it at once;
   * "Version i ri" and "Dërgo përsëri" ask for it. With fresh costs the
   * lines take today's catalogue costs (after expiry).
   */
  private async nextVersion(
    tx: Tx,
    offer: OfferRow,
    version: VersionRow,
    opts: { freshCosts: boolean; actorId: number; trigger: GuardTrigger },
  ) {
    const draft = draftOf(offer, version);
    if (opts.freshCosts) {
      const costs = await this.catalog.currentCostMap(tx);
      draft.lines = draft.lines.map((l) => {
        const k = l.productId
          ? `p${l.productId}`
          : l.serviceKey
            ? `s${l.serviceKey}`
            : null;
        const cur = k ? costs.get(k) : undefined;
        return cur
          ? {
              ...l,
              unitCostCents: cur.unitCostCents,
              costSource: COST_TO_ENGINE[cur.source],
              costDate: cur.costDate,
            }
          : l;
      });
    }
    // The author stays the author: the copy is theirs (7.3).
    const author = version.createdById;
    const next = await tx.offerVersion.create({
      data: {
        offerId: offer.id,
        versionNo: version.versionNo + 1,
        priceCents: version.priceCents,
        priceSource: version.priceSource,
        targetMarginBp: version.targetMarginBp,
        standardPriceCents: version.standardPriceCents,
        standardMarginBp: version.standardMarginBp,
        vatBp: version.vatBp,
        paymentPlan: version.paymentPlan as Prisma.InputJsonValue,
        validityDays: version.validityDays,
        deliveryWeeks: version.deliveryWeeks,
        workmanshipWarrantyYears: version.workmanshipWarrantyYears,
        reserveBp: version.reserveBp,
        recipeId: version.recipeId,
        recipeSnapshot: version.recipeSnapshot ?? Prisma.JsonNull,
        createdById: author,
      },
    });
    await tx.offer.update({
      where: { id: offer.id },
      data: { currentVersionId: next.id },
    });
    const fresh = await tx.offerVersion.findUniqueOrThrow({
      where: { id: next.id },
      include: versionInclude,
    });
    const { e, c } = await this.offers.write(tx, offer, fresh, draft, author);
    await this.offers.storeRun(
      tx,
      next.id,
      opts.trigger,
      draft,
      c,
      e,
      opts.actorId,
    );
    await this.offers.event(
      tx,
      offer.id,
      next.id,
      opts.actorId,
      'version',
      `hapi v${next.versionNo} si kopje e v${version.versionNo}${opts.freshCosts ? ', me kostot e sotme' : ''}`,
    );
    await this.offers.event(tx, offer.id, next.id, null, 'roja', runText(e));
    return { next, e };
  }

  // ---------- 7.3 · Dërgo për miratim ----------

  async send(
    ctx: OfertatContext,
    id: number,
    body: {
      versionId: number;
      reason: string;
      clientExpectsBy?: string | null;
      acceptCondition?: boolean;
    },
  ) {
    const reason = text(body.reason, 2000, 'arsyetimin');
    const expects = isoOrNull(body.clientExpectsBy, 'Data e klientit');
    const owners = await this.offers.owners();
    const result = await this.prisma.$transaction(async (tx) => {
      await lockOffer(tx, id);
      const { offer, version } = await this.offers.loadOffer(id, tx);
      if (version.id !== body.versionId) {
        throw new ConflictException(
          'Oferta ka një version më të ri. Rifresko faqen.',
        );
      }
      if (
        version.lockedAt ||
        !EDITABLE.includes(offer.status) ||
        offer.cancelledAt
      ) {
        throw new ConflictException(LOCKED);
      }
      const d = draftOf(offer, version);
      const c = await this.offers.contextOf(offer.id, d, tx);
      const e = evaluateDraft(d, c);
      const route = e.summary.route;
      if (route === 'bllokuar') {
        throw bad(
          'Oferta është e bllokuar. Projekti teknik duhet rregulluar; askush nuk e miraton.',
        );
      }
      if (route === 'shkalla_0') {
        throw bad('Oferta nuk kërkon miratim. Krijo ofertën PDF.');
      }
      // A missing document goes out as a written condition (8.6).
      const missing = c.limits.requiredDocuments.filter((k) => !c.documents[k]);
      if (missing.length && !body.acceptCondition) {
        throw bad('Konfirmo kushtin për dokumentin që mungon.');
      }
      const conditions = [
        ...d.conditions,
        ...missing
          .map((k) => DOC_CONDITIONS[k])
          .filter((t) => !d.conditions.includes(t)),
      ];

      const editors = await this.offers.editorsOf(tx, version.id);
      const deciders = owners.filter((o) => !editors.has(o.id));
      if (!deciders.length) {
        throw bad('Nuk ka pronar që mund ta miratojë këtë ofertë.');
      }
      const level = route === 'shkalla_2' ? 2 : 1;
      const today = kosovoDay(new Date());
      const validUntil = addDays(today, d.validityDays);

      // The condition goes in first: once locked, the version never changes.
      await tx.offerVersion.update({
        where: { id: version.id },
        data: {
          conditions,
          lockedAt: new Date(),
          lockedById: ctx.user.id,
          updatedById: ctx.user.id,
        },
      });
      await tx.offer.update({
        where: { id: offer.id },
        data: {
          status: OfferStatus.PRET_MIRATIM,
          validUntil: dateOf(validUntil),
          updatedById: ctx.user.id,
        },
      });
      const locked = { ...d, conditions };
      const e2 = evaluateDraft(locked, c);
      await this.offers.storeRun(
        tx,
        version.id,
        GuardTrigger.SEND,
        locked,
        c,
        e2,
        ctx.user.id,
      );
      const rows =
        level === 1
          ? [{ approverId: null as number | null }]
          : deciders.map((o) => ({ approverId: o.id as number | null }));
      for (const r of rows) {
        await tx.offerApproval.create({
          data: {
            versionId: version.id,
            level,
            askedById: ctx.user.id,
            reason,
            clientExpectsBy: expects ? dateOf(expects) : null,
            approverId: r.approverId,
          },
        });
      }
      const single = level === 2 && deciders.length < owners.length;
      await this.offers.event(
        tx,
        offer.id,
        version.id,
        ctx.user.id,
        'sent',
        'e dërgoi për miratim, me arsyetim',
        { reason, clientExpectsBy: expects, level },
      );
      await this.offers.event(
        tx,
        offer.id,
        version.id,
        null,
        'roja',
        level === 2
          ? single
            ? 'shkalla 2 · një miratues i pavarur'
            : 'kërkon të dy pronarët'
          : 'kërkon një pronar',
      );
      await this.notifications.notify(
        tx,
        deciders.map((o) => o.id),
        {
          type: 'OFERTA_PER_MIRATIM',
          title: `Ofertë për miratim: ${offer.number}`,
          body: `${offer.siteName || offer.clientName} · ${fmtEur(e2.price.priceCents, 2)} · nga ${first(ctx.user.fullName)}`,
          link: `/ofertat/${offer.id}/vendimi`,
        },
      );
      return { status: OfferStatus.PRET_MIRATIM };
    }, OFERTAT_TX);
    return result;
  }

  // ---------- 8.7 · the owner's decision ----------

  /** What the decision page shows (8.7). Roles with cost access only. */
  async decisionView(ctx: OfertatContext, id: number) {
    if (!ctx.can.seeCost) {
      throw new ForbiddenException('Vendimi shihet vetëm me qasje në kosto.');
    }
    const offer = await this.prisma.offer.findUnique({ where: { id } });
    if (!offer) throw new NotFoundException('Oferta nuk u gjet.');
    // The version that was sent: the latest one with approvals.
    const asked = await this.prisma.offerApproval.findFirst({
      where: { version: { offerId: id } },
      orderBy: { id: 'desc' },
      select: { versionId: true },
    });
    if (!asked)
      throw new NotFoundException('Oferta nuk është dërguar për miratim.');
    const version = await this.prisma.offerVersion.findUniqueOrThrow({
      where: { id: asked.versionId },
      include: versionInclude,
    });
    const { d, e, run } = await this.judged(this.prisma, offer, version);
    const settings = await this.limitsService.settings();
    const approvals = await this.approvalsOf(this.prisma, version.id);
    const editors = await this.offers.editorsOf(this.prisma, version.id);
    const owners = await this.offers.owners();
    const people = await this.offers.names([
      ...approvals.map((a) => a.askedById),
      ...approvals.map((a) => a.approverId),
      ...editors,
    ]);
    const ask = approvals[0];
    const level = ask.level;
    const open = approvals.filter((a) => !a.closedAt);
    const me = ctx.user.id;
    const isEditor = editors.has(me);
    const mine = level === 1 ? open[0] : open.find((a) => a.approverId === me);
    const myDecision = approvals.find((a) => a.approverId === me && a.decision);
    const deciders = owners.filter((o) => !editors.has(o.id));

    let whyNot: string | null = null;
    if (!ctx.can.decide) whyNot = 'Vendosin vetëm pronarët.';
    else if (isEditor) whyNot = 'Nuk mund ta miratosh ofertën tënde.';
    else if (offer.status !== OfferStatus.PRET_MIRATIM || !mine)
      whyNot = myDecision
        ? 'Ke vendosur tashmë.'
        : 'Oferta nuk pret vendimin tënd.';
    else if (run?.route === GuardRoute.BLLOKUAR)
      whyNot = 'Oferta është e bllokuar. Askush nuk e miraton.';

    const results = run?.results ?? [];
    const notPassing = results
      .filter((r) => r.result !== 'KALON' && r.result !== 'PA_KUFI')
      .map((r) => ({
        key: r.checkKey,
        title: CHECK_TITLES[r.checkKey as CheckKey] ?? r.checkKey,
        result: r.result.toLowerCase() as CheckResult,
        valueText: r.value,
        limitText: r.limitText,
        message: r.message,
      }));
    const passing = results.filter((r) => r.result === 'KALON');
    const wp = e.system.kwp ? e.system.kwp.mul(1000) : null;
    const perWp = (cents: number) =>
      wp && !wp.isZero() ? fmtEurPerWp(Q.frac(cents, 100).div(wp)) : '—';
    const share = (cents: number) =>
      e.price.priceCents > 0
        ? fmtShare(Q.frac(cents, e.price.priceCents))
        : '—';
    const labels = new Map(
      (
        await this.prisma.costGroup.findMany({
          select: { key: true, label: true },
        })
      ).map((g) => [g.key, g.label]),
    );
    const groups = Object.entries(e.cost.byGroup)
      .filter(([, cents]) => cents > 0)
      .map(([key, cents]) => ({ key, label: labels.get(key) ?? key, cents }));
    const rows = [
      ...groups,
      {
        key: 'rezerva',
        label: 'Rezervë për rreziqe',
        cents: e.cost.reserveCents,
      },
    ].map((g) => ({
      ...g,
      costText: fmtEur(g.cents, 2),
      perWpText: perWp(g.cents),
      shareText: share(g.cents),
    }));

    const askedAt = ask.askedAt;
    const deadline = addWorkingDays(
      kosovoDay(askedAt),
      settings.answerWorkingDays,
    );
    const others = deciders.filter((o) => o.id !== me);
    const author = people.get(ask.askedById) ?? '—';
    const rule =
      level === 1
        ? `Mjafton një pronar.${others.length && !isEditor ? ` ${others.map((o) => first(o.fullName)).join(' dhe ')} njoftohet pas vendimit.` : ''} ${first(author)} nuk e miraton ofertën e vet.`
        : deciders.length < owners.length
          ? `Duhen të dy pronarët, por njëri është autori: vendos ${deciders.map((o) => first(o.fullName)).join(' ')} vetëm (shkalla 2 · një miratues i pavarur).`
          : 'Duhen të dy pronarët. Oferta del kur miratojnë të dy.';
    const l =
      (run?.rulesSnapshot as unknown as GuardLimits | undefined) ?? null;
    // "Oferta të ngjashme": the latest offers of the same type, as the list
    // shows them (same numbers, same access).
    const similar = (await this.offers.list(ctx)).rows
      .filter(
        (r) =>
          r.id !== offer.id &&
          r.projectType === offer.projectType &&
          !r.cancelled,
      )
      .slice(0, 4)
      .map((r) => ({
        id: r.id,
        number: r.number,
        siteName: r.siteName,
        kwpText: r.kwpText,
        perWpText: r.perWpText,
        marginText: r.marginText,
        statusLabel: r.statusLabel,
      }));

    return {
      offer: {
        id: offer.id,
        number: offer.number,
        status: offer.status,
        statusLabel: STATUS_LABELS[offer.status],
        siteName: offer.siteName,
        clientName: offer.clientName,
        typeLabel: TYPE_LABELS[offer.projectType],
        roofLabel:
          settings.roofTypes.find((r) => r.key === offer.roofType)?.label ??
          null,
        validUntil: day(offer.validUntil),
      },
      version: { id: version.id, versionNo: version.versionNo },
      isDemo: Boolean(
        version.recipeId &&
        (
          await this.prisma.offerRecipe.findUnique({
            where: { id: version.recipeId },
            select: { isDemo: true },
          })
        )?.isDemo,
      ),
      numbers: {
        kwpText: e.system.kwp ? `${e.system.kwp.toFixed(2)} kWp` : '—',
        priceText: fmtEur(e.price.priceCents, 2),
        perWpText: e.price.pricePerWp ? fmtEurPerWp(e.price.pricePerWp) : '—',
        marginText: e.price.margin ? fmtShare(e.price.margin) : '—',
        discountText: fmtShare(e.price.discount),
        profitText: fmtEur(e.price.profitCents, 2),
        costText: fmtEur(e.cost.costCents, 2),
        costPerWpText: e.cost.costPerWp ? fmtEurPerWp(e.cost.costPerWp) : '—',
      },
      sentBy: { id: ask.askedById, fullName: author },
      sentAt: askedAt,
      reason: ask.reason,
      clientExpectsBy: day(ask.clientExpectsBy),
      checks: notPassing,
      passing: {
        count: passing.length,
        technical: passing.filter((r) => r.checkKey.startsWith('C')).length,
      },
      costRows: rows,
      similar,
      whatIf: {
        passingText:
          e.price.passingPriceCents !== null
            ? `${fmtEur(e.price.passingPriceCents, 2)} · ${perWp(e.price.passingPriceCents)}`
            : null,
        differenceText:
          e.price.passingPriceCents !== null
            ? `${e.price.passingPriceCents >= e.price.priceCents ? '+' : '−'}${fmtEur(Math.abs(e.price.passingPriceCents - e.price.priceCents), 2)}`
            : null,
        costCutText:
          e.price.costReductionCents !== null
            ? fmtEur(e.price.costReductionCents, 2)
            : null,
        standardText: `${fmtEur(e.price.standardPriceCents, 2)} · marzha ${fmtBpLimit(d.standardMarginBp)}`,
        floorText:
          e.price.floorPriceCents !== null && l?.marginFloorBp != null
            ? `Dyshemeja ${fmtBpLimit(l.marginFloorBp)}, nën të vendosin të dy · ${fmtEur(e.price.floorPriceCents, 2)}`
            : null,
      },
      who: {
        level,
        rule: rule.trim(),
        waitingSince: askedAt,
        deadline,
        late: kosovoDay(new Date()) > deadline,
        answerWorkingDays: settings.answerWorkingDays,
      },
      approvals: approvals.map((a) => ({
        id: a.id,
        level: a.level,
        approver: a.approverId
          ? { id: a.approverId, fullName: people.get(a.approverId) ?? '—' }
          : null,
        decision: a.decision,
        decisionText: a.decision ? DECISION_TEXT[a.decision] : null,
        decisionReason: a.decisionReason,
        conditionText: a.conditionText,
        decidedAt: a.decidedAt,
        closedAt: a.closedAt,
      })),
      can: { decide: whyNot === null },
      whyNot,
      validNote: `Miratimi vlen vetëm për versionin v${version.versionNo}${offer.validUntil ? ` dhe deri më ${fmtDate(day(offer.validUntil)!)}` : ''}.`,
    };
  }

  async decide(
    ctx: OfertatContext,
    id: number,
    body: {
      versionId: number;
      decision: OfferApprovalDecision;
      reason: string;
      condition?: string | null;
    },
  ) {
    if (!Object.values(OfferApprovalDecision).includes(body.decision)) {
      throw bad('Zgjidh vendimin.');
    }
    const reason = text(body.reason, 2000, 'arsyen ose komentin');
    const condition =
      body.decision === OfferApprovalDecision.APPROVED_CONDITION
        ? text(body.condition, 500, 'kushtin')
        : null;
    const owners = await this.offers.owners();
    return this.prisma.$transaction(async (tx) => {
      await lockOffer(tx, id);
      const offer = await tx.offer.findUnique({ where: { id } });
      if (!offer) throw new NotFoundException('Oferta nuk u gjet.');
      const version = await tx.offerVersion.findUnique({
        where: { id: body.versionId },
        include: versionInclude,
      });
      if (!version || version.offerId !== id) {
        throw new NotFoundException('Versioni nuk u gjet.');
      }
      const approvals = await this.approvalsOf(tx, version.id);
      // A second click returns the first decision (7.4).
      const already = approvals.find(
        (a) => a.approverId === ctx.user.id && a.decision,
      );
      if (already) {
        return {
          status: offer.status,
          decision: already.decision,
          repeated: true,
        };
      }
      const editors = await this.offers.editorsOf(tx, version.id);
      if (editors.has(ctx.user.id)) {
        throw new ForbiddenException('Nuk mund ta miratosh ofertën tënde.');
      }
      if (
        offer.status !== OfferStatus.PRET_MIRATIM ||
        offer.currentVersionId !== version.id
      ) {
        throw new ConflictException('Oferta nuk pret miratim.');
      }
      const level = approvals[0]?.level ?? 1;
      const open = approvals.filter((a) => !a.closedAt);
      const mine =
        level === 1 ? open[0] : open.find((a) => a.approverId === ctx.user.id);
      if (!mine) {
        throw new ForbiddenException('Kjo kërkesë nuk është për ty.');
      }
      const { d, c, e, run } = await this.judged(tx, offer, version);
      // Blocking checks are never approved, by anyone (A-6).
      if (
        run?.route === GuardRoute.BLLOKUAR ||
        e.summary.route === 'bllokuar'
      ) {
        throw new ForbiddenException(
          'Oferta është e bllokuar. Askush nuk e miraton.',
        );
      }
      const now = new Date();
      await tx.offerApproval.update({
        where: { id: mine.id },
        data: {
          approverId: ctx.user.id,
          decision: body.decision,
          decisionReason: reason,
          conditionText: condition,
          decidedAt: now,
          validUntil: offer.validUntil,
          closedAt: now,
        },
      });
      await this.offers.storeRun(
        tx,
        version.id,
        GuardTrigger.APPROVE,
        d,
        c,
        e,
        ctx.user.id,
      );
      await this.offers.event(
        tx,
        offer.id,
        version.id,
        ctx.user.id,
        'decided',
        `${DECISION_TEXT[body.decision]}${condition ? `: ${condition}` : ''}, me arsye`,
        { decision: body.decision, reason, condition },
      );

      const returned = body.decision === OfferApprovalDecision.RETURNED;
      const stillOpen = open.filter((a) => a.id !== mine.id);
      let status: OfferStatus = OfferStatus.PRET_MIRATIM;
      if (returned || level === 1) {
        // Level 1: the first owner closes it. A return closes every row.
        for (const a of stillOpen) {
          await tx.offerApproval.update({
            where: { id: a.id },
            data: { closedAt: now },
          });
        }
      }
      if (returned) {
        status = OfferStatus.E_KTHYER;
      } else if (level === 1 || !stillOpen.length) {
        status = OfferStatus.E_MIRATUAR;
      }
      if (status !== OfferStatus.PRET_MIRATIM) {
        await tx.offer.update({
          where: { id: offer.id },
          data: { status, updatedById: ctx.user.id },
        });
      }
      if (status === OfferStatus.E_KTHYER) {
        // The returned offer is editable again, as the next version.
        await this.nextVersion(tx, { ...offer, status }, version, {
          freshCosts: false,
          actorId: ctx.user.id,
          trigger: GuardTrigger.APPROVE,
        });
      }
      if (status === OfferStatus.E_MIRATUAR) {
        await this.offers.event(
          tx,
          offer.id,
          version.id,
          null,
          'roja',
          `PDF-ja u hap për v${version.versionNo}`,
        );
      }

      // Who is told: the author, and the other owners (level 1).
      const others = owners
        .filter((o) => o.id !== ctx.user.id && !editors.has(o.id))
        .map((o) => o.id);
      const word =
        status === OfferStatus.PRET_MIRATIM
          ? `${DECISION_TEXT[body.decision]}; pret pronarin tjetër`
          : DECISION_TEXT[body.decision];
      await this.notifications.notify(tx, [...editors], {
        type: 'OFERTA_VENDIMI',
        title: `${first(ctx.user.fullName)} ${word}: ${offer.number}`,
        body: reason,
        link: `/ofertat/${offer.id}`,
      });
      if (level === 1 && others.length) {
        await this.notifications.notify(tx, others, {
          type: 'OFERTA_VENDIMI',
          title: `${first(ctx.user.fullName)} vendosi për ${offer.number}`,
          body: `${DECISION_TEXT[body.decision]}. Nuk pret më vendimin tënd.`,
          link: `/ofertat/${offer.id}/vendimi`,
        });
      }
      return { status, decision: body.decision, repeated: false };
    }, OFERTAT_TX);
  }

  // ---------- 8.9 · the PDF and sending ----------

  private async pdfInput(
    offer: OfferRow,
    version: VersionRow,
    e: Evaluation,
    d: OfferDraft,
  ) {
    const settings = await this.limitsService.settings();
    const approvals = await this.approvalsOf(this.prisma, version.id);
    const roof = settings.roofTypes.find(
      (r) => r.key === offer.roofType,
    )?.label;
    const panel = await this.prisma.product.findUnique({
      where: { id: d.panelProductId ?? -1 },
      select: { powerWatts: true },
    });
    const kwhKwp = d.promisedKwhKwp ?? d.pvgisKwhKwp;
    const today = kosovoDay(new Date());
    const input: OfferPdfInput = {
      number: offer.number,
      versionNo: version.versionNo,
      date: today,
      validUntil: day(offer.validUntil) ?? addDays(today, d.validityDays),
      clientName: offer.clientName,
      siteName: offer.siteName,
      siteKind:
        offer.projectType === 'TOKE'
          ? 'në tokë'
          : roof
            ? `kulm, ${roof.toLowerCase()}`
            : 'kulm',
      kwp: e.system.kwp,
      panels: e.system.panels,
      panelW: panel?.powerWatts != null ? Q.of(String(panel.powerWatts)) : null,
      inverters: d.inverters,
      inverterKw:
        e.system.acKw && d.inverters ? e.system.acKw.div(d.inverters) : null,
      yieldMwh: e.system.yieldMwh,
      kwhKwp: kwhKwp ? Q.of(kwhKwp) : null,
      priceCents: e.price.priceCents,
      vatBp: d.vatBp,
      vatCents: e.price.vatCents,
      totalCents: e.price.totalWithVatCents,
      plan: d.paymentPlan.map((s, i) => ({
        label: s.label,
        shareBp: s.shareBp,
        trigger: s.trigger,
        cents: e.price.instalmentsCents[i] ?? 0,
      })),
      inclusions: d.inclusions,
      exclusions: d.exclusions,
      conditions: [
        ...d.conditions,
        ...approvals
          .filter(
            (a) =>
              a.decision === OfferApprovalDecision.APPROVED_CONDITION &&
              a.conditionText,
          )
          .map((a) => a.conditionText!),
      ],
      deliveryWeeks: d.deliveryWeeks,
      deliveryNote: d.deliveryNote,
      warrantyYears: d.workmanshipWarrantyYears,
    };
    return input;
  }

  /** "Shiko si del PDF-ja": the PDF as it would be today, not stored. */
  async previewPdf(ctx: OfertatContext, id: number) {
    const { offer, version } = await this.offers.loadOffer(id);
    this.offers.canOpen(ctx, offer.status);
    const { d, e } = await this.judged(this.prisma, offer, version);
    const pdf = await buildOfferPdf(await this.pdfInput(offer, version, e, d));
    return { pdf, name: offerPdfName(offer.number, version.versionNo) };
  }

  /**
   * "Krijo ofertën PDF" (8.9): when the guard says shkalla 0 (D-5: the
   * author too) or the version is approved. Locks the version and stores
   * the file; a version's PDF is made once and never changes (A-14).
   */
  async createPdf(
    ctx: OfertatContext,
    id: number,
    body: { versionId: number },
  ) {
    const { offer, version } = await this.offers.loadOffer(id);
    if (version.id !== body.versionId) {
      throw new ConflictException(
        'Oferta ka një version më të ri. Rifresko faqen.',
      );
    }
    const existing = await this.prisma.offerDocument.findFirst({
      where: {
        versionId: version.id,
        kind: OfferDocumentKind.OFFER_PDF,
        cancelledAt: null,
      },
    });
    if (existing) return { documentId: existing.id, repeated: true };

    const { d, c, e } = await this.judged(this.prisma, offer, version);
    const approved =
      offer.status === OfferStatus.E_MIRATUAR && Boolean(version.lockedAt);
    const clean =
      EDITABLE.includes(offer.status) &&
      !version.lockedAt &&
      e.summary.route === 'shkalla_0';
    if (!approved && !clean) {
      throw bad(
        e.summary.route === 'bllokuar'
          ? 'Oferta është e bllokuar.'
          : 'PDF-ja hapet kur roja kalon ose pasi pronari e miraton.',
      );
    }
    const today = kosovoDay(new Date());
    const validUntil =
      day(offer.validUntil) && approved
        ? day(offer.validUntil)!
        : addDays(today, d.validityDays);
    const input = await this.pdfInput(
      { ...offer, validUntil: dateOf(validUntil) },
      version,
      e,
      d,
    );
    const pdf = await buildOfferPdf(input);
    const name = offerPdfName(offer.number, version.versionNo);
    const sha256 = createHash('sha256').update(pdf).digest('hex');

    const save = async (dir: string) => {
      const tmp = join(this.files.tmpDir, randomUUID());
      await writeFile(tmp, pdf);
      return this.files.storeIn(
        dir,
        {
          path: tmp,
          originalname: name,
          mimetype: 'application/pdf',
        } as Express.Multer.File,
        'document',
      );
    };
    const stored = await save(`offers/${offer.id}/pdf`);
    // The project's Dokumentet gets its own copy: removing it there never
    // touches the offer's file.
    const forProject = offer.projectId
      ? await save(`projects/${offer.projectId}`)
      : null;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockOffer(tx, id);
        const now = await this.offers.loadOffer(id, tx);
        if (
          now.version.id !== version.id ||
          now.version.updatedAt.getTime() !== version.updatedAt.getTime() ||
          now.offer.status !== offer.status
        ) {
          throw new ConflictException(
            'Oferta ndryshoi ndërkohë. Provo përsëri.',
          );
        }
        if (clean) {
          await tx.offerVersion.update({
            where: { id: version.id },
            data: { lockedAt: new Date(), lockedById: ctx.user.id },
          });
          await tx.offer.update({
            where: { id: offer.id },
            data: {
              status: OfferStatus.E_MIRATUAR,
              validUntil: dateOf(validUntil),
              updatedById: ctx.user.id,
            },
          });
        }
        await this.offers.storeRun(
          tx,
          version.id,
          GuardTrigger.PDF,
          d,
          c,
          e,
          ctx.user.id,
        );
        const projectFile = forProject
          ? await tx.projectFile.create({
              data: {
                ...forProject,
                projectId: offer.projectId!,
                kind: ProjectFileKind.DOCUMENT,
                category: 'Oferta',
                uploadedById: ctx.user.id,
              },
            })
          : null;
        if (projectFile) {
          await logActivity(
            tx,
            offer.projectId!,
            ctx.user.id,
            `U krijua oferta PDF: ${name}`,
          );
        }
        const doc = await tx.offerDocument.create({
          data: {
            offerId: offer.id,
            versionId: version.id,
            kind: OfferDocumentKind.OFFER_PDF,
            name: stored.name,
            mimeType: stored.mimeType,
            size: stored.size,
            storagePath: stored.storagePath,
            projectFileId: projectFile?.id ?? null,
            sha256,
            uploadedById: ctx.user.id,
          },
        });
        await this.offers.event(
          tx,
          offer.id,
          version.id,
          ctx.user.id,
          'pdf',
          `krijoi ofertën PDF · v${version.versionNo}${clean ? ', pa miratim (të gjitha kontrollet kalojnë)' : ''}`,
        );
        return { documentId: doc.id, repeated: false };
      }, OFERTAT_TX);
    } catch (err) {
      await this.files.remove(stored.storagePath).catch(() => undefined);
      if (forProject)
        await this.files.remove(forProject.storagePath).catch(() => undefined);
      throw err;
    }
  }

  /** "Dërgo klientit": who it went to and when (8.9). */
  async markSent(
    ctx: OfertatContext,
    id: number,
    body: { sentTo: string; sentOn?: string | null },
  ) {
    const sentTo = text(body.sentTo, 300, 'kujt iu dërgua');
    const sentOn = isoOrNull(body.sentOn, 'Data') ?? kosovoDay(new Date());
    return this.prisma.$transaction(async (tx) => {
      await lockOffer(tx, id);
      const { offer, version } = await this.offers.loadOffer(id, tx);
      if (offer.status !== OfferStatus.E_MIRATUAR) {
        throw new ConflictException(
          'Dërgohet vetëm një ofertë e miratuar, me PDF.',
        );
      }
      const pdf = await tx.offerDocument.findFirst({
        where: {
          versionId: version.id,
          kind: OfferDocumentKind.OFFER_PDF,
          cancelledAt: null,
        },
      });
      if (!pdf) throw bad('Krijo fillimisht ofertën PDF.');
      await tx.offerDocument.update({
        where: { id: pdf.id },
        data: { sentTo, sentAt: dateOf(sentOn), sentById: ctx.user.id },
      });
      await tx.offer.update({
        where: { id: offer.id },
        data: { status: OfferStatus.E_DERGUAR, updatedById: ctx.user.id },
      });
      await this.offers.event(
        tx,
        offer.id,
        version.id,
        ctx.user.id,
        'sent_client',
        `ia dërgoi klientit (${sentTo}) më ${fmtDate(sentOn)}`,
      );
      return { status: OfferStatus.E_DERGUAR };
    }, OFERTAT_TX);
  }

  // ---------- 7.6 · the client's answer ----------

  async answer(
    ctx: OfertatContext,
    id: number,
    body: {
      answer: OfferClientAnswerKind;
      answeredOn?: string | null;
      refusalReason?: OfferRefusalReason | null;
      note?: string | null;
      projectId?: number | null;
    },
  ) {
    if (!Object.values(OfferClientAnswerKind).includes(body.answer)) {
      throw bad('Zgjidh përgjigjen e klientit.');
    }
    const accepted = body.answer === OfferClientAnswerKind.ACCEPTED;
    if (
      !accepted &&
      !Object.values(OfferRefusalReason).includes(body.refusalReason!)
    ) {
      throw bad('Zgjidh arsyen e refuzimit.');
    }
    const answeredOn =
      isoOrNull(body.answeredOn, 'Data') ?? kosovoDay(new Date());
    const note =
      typeof body.note === 'string' && body.note.trim()
        ? body.note.trim().slice(0, 1000)
        : null;
    const owners = await this.ownerIds();
    return this.prisma.$transaction(async (tx) => {
      await lockOffer(tx, id);
      const { offer, version } = await this.offers.loadOffer(id, tx);
      if (offer.status !== OfferStatus.E_DERGUAR) {
        throw new ConflictException(
          'Përgjigjja shënohet pasi oferta i dërgohet klientit.',
        );
      }
      let projectId = offer.projectId;
      if (accepted && !projectId && body.projectId) {
        const p = await tx.project.findUnique({
          where: { id: body.projectId },
          select: { id: true, outcome: true },
        });
        if (!p || p.outcome !== DealOutcome.OPEN) {
          throw bad('Projekti nuk u gjet ose është i mbyllur.');
        }
        projectId = p.id;
        await tx.offer.update({ where: { id: offer.id }, data: { projectId } });
        await this.offers.event(
          tx,
          offer.id,
          version.id,
          ctx.user.id,
          'linked',
          'e lidhi ofertën me projektin',
        );
      }
      await tx.offerClientAnswer.create({
        data: {
          offerId: offer.id,
          versionId: version.id,
          answer: body.answer,
          answeredOn: dateOf(answeredOn),
          refusalReason: accepted ? null : body.refusalReason!,
          note,
          recordedById: ctx.user.id,
        },
      });
      const status = accepted ? OfferStatus.E_PRANUAR : OfferStatus.E_REFUZUAR;
      await tx.offer.update({
        where: { id: offer.id },
        data: { status, updatedById: ctx.user.id },
      });
      await this.offers.event(
        tx,
        offer.id,
        version.id,
        ctx.user.id,
        'answer',
        accepted
          ? `shënoi që klienti e pranoi më ${fmtDate(answeredOn)}`
          : `shënoi që klienti e refuzoi më ${fmtDate(answeredOn)} · ${REFUSAL_LABELS[body.refusalReason!]}`,
        { note },
      );
      if (accepted && projectId) {
        // Section 10: the accepted offer moves the project to phase 2.
        const p = await tx.project.findUniqueOrThrow({
          where: { id: projectId },
          select: { stage: true },
        });
        await logActivity(
          tx,
          projectId,
          ctx.user.id,
          `Oferta ${offer.number} v${version.versionNo} u pranua nga klienti`,
        );
        if (p.stage === ProjectStage.REQUEST) {
          await this.projects.changeStageIn(
            tx,
            projectId,
            {
              stage: ProjectStage.OFFER,
              force: true,
              reason: `Oferta ${offer.number} u pranua nga klienti`,
            },
            ctx.user.id,
          );
          await this.offers.event(
            tx,
            offer.id,
            version.id,
            null,
            'project',
            'projekti kaloi në fazën 2, Oferta & kontrata',
          );
        }
      }
      await this.notifications.notify(
        tx,
        owners.filter((o) => o !== ctx.user.id),
        {
          type: accepted ? 'OFERTA_PRANUAR' : 'OFERTA_REFUZUAR',
          title: `${offer.number}: klienti ${accepted ? 'e pranoi' : 'e refuzoi'}`,
          body: offer.siteName || offer.clientName,
          link: `/ofertat/${offer.id}`,
        },
      );
      return { status, projectId, needsProject: accepted && !projectId };
    }, OFERTAT_TX);
  }

  // ---------- 7.2 · new versions and cancelling ----------

  /** "Version i ri" (sent or approved) and "Dërgo përsëri" (expired). */
  async newVersion(
    ctx: OfertatContext,
    id: number,
    body: { versionId: number },
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockOffer(tx, id);
      const { offer, version } = await this.offers.loadOffer(id, tx);
      if (version.id !== body.versionId) {
        throw new ConflictException(
          'Oferta ka një version më të ri. Rifresko faqen.',
        );
      }
      const allowed: OfferStatus[] = [
        OfferStatus.E_MIRATUAR,
        OfferStatus.E_DERGUAR,
        OfferStatus.E_SKADUAR,
        OfferStatus.E_REFUZUAR,
      ];
      if (!allowed.includes(offer.status) || !version.lockedAt) {
        throw new ConflictException('Ky version ndryshohet pa version të ri.');
      }
      const expired = offer.status === OfferStatus.E_SKADUAR;
      await tx.offer.update({
        where: { id: offer.id },
        data: {
          status: OfferStatus.DRAFT,
          validUntil: null,
          updatedById: ctx.user.id,
        },
      });
      const { next } = await this.nextVersion(
        tx,
        { ...offer, status: OfferStatus.DRAFT },
        version,
        {
          freshCosts: expired,
          actorId: ctx.user.id,
          trigger: expired ? GuardTrigger.RESEND : GuardTrigger.MANUAL,
        },
      );
      return { versionId: next.id, versionNo: next.versionNo };
    }, OFERTAT_TX);
  }

  /** A wrong offer is cancelled with a note, never deleted (A-14). */
  async cancel(ctx: OfertatContext, id: number, body: { note: string }) {
    const note = text(body.note, 1000, 'pse anulohet');
    return this.prisma.$transaction(async (tx) => {
      await lockOffer(tx, id);
      const { offer, version } = await this.offers.loadOffer(id, tx);
      const closed: OfferStatus[] = [
        OfferStatus.E_PRANUAR,
        OfferStatus.E_ANULUAR,
      ];
      if (closed.includes(offer.status)) {
        throw new ConflictException('Kjo ofertë nuk anulohet më.');
      }
      const now = new Date();
      await tx.offerApproval.updateMany({
        where: { versionId: version.id, closedAt: null, decision: null },
        data: { closedAt: now },
      });
      await tx.offer.update({
        where: { id: offer.id },
        data: {
          status: OfferStatus.E_ANULUAR,
          cancelledAt: now,
          cancelledById: ctx.user.id,
          cancelNote: note,
          updatedById: ctx.user.id,
        },
      });
      await this.offers.event(
        tx,
        offer.id,
        version.id,
        ctx.user.id,
        'cancelled',
        `e anuloi ofertën: ${note}`,
      );
      return { status: OfferStatus.E_ANULUAR };
    }, OFERTAT_TX);
  }

  // ---------- 7.5 · expiry (daily) ----------

  /** Offers past their end date (Kosovo day) become E_SKADUAR. */
  async expire(now: Date = new Date()) {
    const today = dateOf(kosovoDay(now));
    const due = await this.prisma.offer.findMany({
      where: { status: { in: EXPIRING }, validUntil: { lt: today } },
      select: { id: true },
    });
    let n = 0;
    for (const { id } of due) {
      n += await this.prisma.$transaction(async (tx) => {
        await lockOffer(tx, id);
        const o = await tx.offer.findUniqueOrThrow({ where: { id } });
        if (
          !EXPIRING.includes(o.status) ||
          !o.validUntil ||
          o.validUntil >= today
        )
          return 0;
        await tx.offerApproval.updateMany({
          where: {
            versionId: o.currentVersionId ?? -1,
            closedAt: null,
            decision: null,
          },
          data: { closedAt: now },
        });
        await tx.offer.update({
          where: { id },
          data: { status: OfferStatus.E_SKADUAR },
        });
        await this.offers.event(
          tx,
          id,
          o.currentVersionId,
          null,
          'expired',
          `afati kaloi më ${fmtDate(day(o.validUntil)!)} pa përgjigje`,
        );
        await this.notifications.notify(tx, [o.preparedById], {
          type: 'OFERTA_SKADUAR',
          title: `${o.number} skadoi`,
          body: 'Dërgo përsëri krijon një version të ri me kostot e sotme.',
          link: `/ofertat/${id}`,
        });
        return 1;
      }, OFERTAT_TX);
    }
    return n;
  }

  // ---------- "Pret nga ti" (section 10) ----------

  /** Requests that wait on this owner, oldest first. */
  async waitingFor(userId: number) {
    const owners = await this.ownerIds();
    if (!owners.includes(userId)) return [];
    const settings = await this.limitsService.settings();
    const open = await this.prisma.offerApproval.findMany({
      where: {
        closedAt: null,
        OR: [{ level: 1 }, { level: 2, approverId: userId }],
        version: { offer: { status: OfferStatus.PRET_MIRATIM } },
      },
      orderBy: [
        { clientExpectsBy: { sort: 'asc', nulls: 'last' } },
        { askedAt: 'asc' },
      ],
      include: {
        version: { select: { id: true, versionNo: true, offer: true } },
      },
    });
    const items: WaitingOffer[] = [];
    const today = kosovoDay(new Date());
    for (const a of open) {
      const editors = await this.offers.editorsOf(this.prisma, a.versionId);
      if (editors.has(userId)) continue;
      const o = a.version.offer;
      const asked = kosovoDay(a.askedAt);
      const deadline = addWorkingDays(asked, settings.answerWorkingDays);
      const days = Math.round(
        (Date.parse(today) - Date.parse(asked)) / 86_400_000,
      );
      items.push({
        approvalId: a.id,
        offerId: o.id,
        projectId: o.projectId,
        number: o.number,
        versionNo: a.version.versionNo,
        title: o.siteName || o.clientName || o.number,
        from: first(await this.userName(a.askedById)),
        askedAt: a.askedAt,
        late: today > deadline,
        waitingText: days >= 1 ? `pret prej ${days} ditësh` : 'sot',
        clientExpectsBy: day(a.clientExpectsBy),
      });
    }
    // Late requests move up (7.4).
    return items.sort((x, y) => Number(y.late) - Number(x.late));
  }

  // ---------- 8.9 · the page of a locked offer ----------

  /**
   * Everything after writing: the approval, the PDF, the versions, the
   * client's answer, the trail, and what this login may do now.
   */
  async panel(ctx: OfertatContext, id: number) {
    const { offer, version } = await this.offers.loadOffer(id);
    this.offers.canOpen(ctx, offer.status);
    const seeCost = ctx.can.seeCost;
    const versions = await this.prisma.offerVersion.findMany({
      where: { offerId: id },
      orderBy: { versionNo: 'asc' },
      include: versionInclude,
    });
    const approvals = await this.prisma.offerApproval.findMany({
      where: { version: { offerId: id } },
      orderBy: { id: 'asc' },
    });
    const pdfs = await this.prisma.offerDocument.findMany({
      where: {
        offerId: id,
        kind: OfferDocumentKind.OFFER_PDF,
        cancelledAt: null,
      },
    });
    const events = await this.prisma.offerEvent.findMany({
      where: { offerId: id },
      orderBy: [{ at: 'asc' }, { id: 'asc' }],
    });
    const answers = await this.prisma.offerClientAnswer.findMany({
      where: { offerId: id },
      orderBy: { id: 'desc' },
      take: 1,
    });
    const people = await this.offers.names([
      ...events.map((e) => e.actorId),
      ...approvals.flatMap((a) => [a.askedById, a.approverId]),
      ...pdfs.map((p) => p.sentById),
    ]);
    const name = (uid: number | null) =>
      uid ? (people.get(uid) ?? '—') : 'Roja';

    const rows: VersionView[] = [];
    for (const v of versions) {
      const { e, run } = await this.judged(this.prisma, offer, v);
      const decided = approvals.filter(
        (a) => a.versionId === v.id && a.decision,
      );
      const isCurrent = v.id === version.id;
      const state = !isCurrent
        ? 'E zëvendësuar'
        : offer.status === OfferStatus.E_MIRATUAR && decided.length
          ? decided.every(
              (a) => a.decision === OfferApprovalDecision.APPROVED_CONDITION,
            )
            ? 'E miratuar me kusht'
            : 'E miratuar si përjashtim'
          : STATUS_LABELS[offer.status];
      rows.push({
        id: v.id,
        versionNo: v.versionNo,
        date: day(v.createdAt),
        priceText: seeCost ? fmtEur(e.price.priceCents, 2) : null,
        perWpText:
          seeCost && e.price.pricePerWp
            ? fmtEurPerWp(e.price.pricePerWp)
            : null,
        marginText: seeCost && e.price.margin ? fmtShare(e.price.margin) : null,
        roja: run
          ? [
              run.nFail ? `${run.nFail} dështon` : null,
              run.nMissing ? `${run.nMissing} mungon` : null,
              run.nBlock ? `${run.nBlock} bllokon` : null,
              run.overValue ? 'mbi kufi' : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Të gjitha kalojnë'
          : '—',
        route: run ? ROUTE_OF[run.route] : null,
        state,
        current: isCurrent,
      });
    }

    const mine = approvals.filter((a) => a.versionId === version.id);
    // E kthyer: the owner's comment on the version before. Free text may name
    // a margin (A-12), so it shows with cost access or to that version's
    // editors, who have to act on it.
    const back =
      offer.status === OfferStatus.E_KTHYER
        ? approvals
            .filter((a) => a.decision === OfferApprovalDecision.RETURNED)
            .at(-1)
        : undefined;
    const returned = back
      ? {
          by: name(back.approverId),
          at: back.decidedAt,
          versionNo:
            versions.find((v) => v.id === back.versionId)?.versionNo ?? null,
          comment:
            seeCost ||
            (await this.offers.editorsOf(this.prisma, back.versionId)).has(
              ctx.user.id,
            )
              ? back.decisionReason
              : null,
        }
      : null;
    const pdf = pdfs.find((p) => p.versionId === version.id) ?? null;
    const { e } = await this.judged(this.prisma, offer, version);
    const editable =
      EDITABLE.includes(offer.status) &&
      !version.lockedAt &&
      !offer.cancelledAt;
    const answerable = offer.status === OfferStatus.E_DERGUAR;
    const projects =
      answerable && !offer.projectId && ctx.can.prepare
        ? await this.prisma.project.findMany({
            where: { outcome: DealOutcome.OPEN },
            orderBy: { updatedAt: 'desc' },
            take: 200,
            select: { id: true, code: true, title: true, stage: true },
          })
        : [];
    const reopen: OfferStatus[] = [
      OfferStatus.E_MIRATUAR,
      OfferStatus.E_DERGUAR,
      OfferStatus.E_SKADUAR,
      OfferStatus.E_REFUZUAR,
    ];
    const closed: OfferStatus[] = [
      OfferStatus.E_PRANUAR,
      OfferStatus.E_ANULUAR,
    ];

    return {
      returned,
      approvals: mine.map((a) => ({
        id: a.id,
        level: a.level,
        askedBy: name(a.askedById),
        askedAt: a.askedAt,
        // Free text may name a margin or a price: cost access only (A-12).
        reason: seeCost ? a.reason : null,
        clientExpectsBy: day(a.clientExpectsBy),
        approver: a.approverId ? name(a.approverId) : null,
        decision: a.decision,
        decisionText: a.decision ? DECISION_TEXT[a.decision] : null,
        decisionReason: seeCost ? a.decisionReason : null,
        conditionText: a.conditionText,
        decidedAt: a.decidedAt,
        validUntil: day(a.validUntil),
        closedAt: a.closedAt,
      })),
      pdf: pdf
        ? {
            id: pdf.id,
            name: pdf.name,
            createdAt: pdf.createdAt,
            url: this.offers.documentUrl(pdf.id),
            sentTo: pdf.sentTo,
            sentAt: day(pdf.sentAt),
            sentBy: pdf.sentById ? name(pdf.sentById) : null,
          }
        : null,
      versions: rows,
      answer: answers[0]
        ? {
            answer: answers[0].answer,
            answeredOn: day(answers[0].answeredOn),
            refusalReason: answers[0].refusalReason,
            refusalText: answers[0].refusalReason
              ? REFUSAL_LABELS[answers[0].refusalReason]
              : null,
            note: answers[0].note,
          }
        : null,
      events: events.map((ev) => {
        const cents = (ev.data as { priceCents?: number } | null)?.priceCents;
        return {
          id: ev.id,
          at: ev.at,
          actor: ev.actorId ? name(ev.actorId) : 'Roja',
          roja: ev.actorId === null,
          kind: ev.kind,
          // Prices only with cost access (A-12).
          text:
            seeCost && typeof cents === 'number'
              ? `${ev.text}, ${fmtEur(cents, 2)}`
              : ev.text,
        };
      }),
      projects,
      route: e.summary.route,
      can: {
        send:
          ctx.can.prepare &&
          editable &&
          (e.summary.route === 'shkalla_1' || e.summary.route === 'shkalla_2'),
        createPdf:
          ctx.can.createPdf &&
          !pdf &&
          ((offer.status === OfferStatus.E_MIRATUAR &&
            Boolean(version.lockedAt)) ||
            (editable && e.summary.route === 'shkalla_0')),
        markSent:
          ctx.can.createPdf &&
          offer.status === OfferStatus.E_MIRATUAR &&
          Boolean(pdf),
        answer: ctx.can.prepare && answerable,
        newVersion:
          ctx.can.prepare &&
          reopen.includes(offer.status) &&
          Boolean(version.lockedAt),
        cancel: ctx.can.prepare && !closed.includes(offer.status),
        decide: ctx.can.decide && offer.status === OfferStatus.PRET_MIRATIM,
        seeDecision: seeCost && approvals.length > 0,
      },
    };
  }

  // ---------- section 10 · the accepted offer for Financa ----------

  /**
   * The budget of the accepted version by cost group, mapped to Financa's
   * keys, with the payment plan as a proposal for the contract's këste and
   * the lines for the stock request. Creates nothing anywhere.
   */
  async budget(ctx: OfertatContext, id: number) {
    if (!ctx.can.seeCost)
      throw new ForbiddenException('Buxheti shihet vetëm me qasje në kosto.');
    const { offer, version } = await this.offers.loadOffer(id);
    if (offer.status !== OfferStatus.E_PRANUAR) {
      throw new ConflictException(
        'Buxheti jepet vetëm për një ofertë të pranuar.',
      );
    }
    const { d, e } = await this.judged(this.prisma, offer, version);
    const groups = await this.prisma.costGroup.findMany({
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    });
    return {
      offerId: offer.id,
      number: offer.number,
      versionNo: version.versionNo,
      projectId: offer.projectId,
      priceCents: e.price.priceCents,
      costCents: e.cost.costCents,
      groups: [
        ...groups
          .filter((g) => (e.cost.byGroup[g.key] ?? 0) > 0)
          .map((g) => ({
            key: g.key,
            label: g.label,
            financaCategoryKey: g.financaCategoryKey,
            cents: e.cost.byGroup[g.key],
          })),
        {
          key: 'rezerva',
          label: 'Rezervë për rreziqe',
          financaCategoryKey: null,
          cents: e.cost.reserveCents,
        },
      ],
      paymentPlan: d.paymentPlan.map((s, i) => ({
        label: s.label,
        shareBp: s.shareBp,
        trigger: s.trigger,
        cents: e.price.instalmentsCents[i] ?? 0,
      })),
      lines: e.cost.lines
        .filter((l) => !d.lines.find((x) => x.key === l.key)?.excluded)
        .map((l) => {
          const dl = d.lines.find((x) => x.key === l.key)!;
          return {
            key: l.key,
            label: dl.label,
            productId: dl.productId,
            qty: l.qty ? l.qty.toFixed(2) : null,
            unit: dl.unit,
          };
        }),
    };
  }
}
