import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  StockMovementType,
  StockRequestStatus,
  StockRole,
} from '@prisma/client';
import { trimToNull } from '../../common/normalize';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateStockRequestDto,
  IssueStockRequestDto,
  RejectStockRequestDto,
} from './dto/stock-request.dto';
import {
  ProductImagesService,
  productRefSelect,
} from './product-images.service';
import {
  projectManagerUserId,
  syncMaterialChecklist,
} from './project-material-sync';
import { StockLedgerService } from './stock-ledger.service';
import { hasStockRole } from '../../middlewares/auth/stock-roles.guard';
import { pastOrToday, qty } from './stock.utils';

const person = { select: { id: true, fullName: true } };

const include = {
  product: { select: productRefSelect },
  project: {
    select: { id: true, title: true, location: true, capacityKw: true },
  },
  requestedBy: person,
  decidedBy: person,
  issuedBy: person,
} satisfies Prisma.StockRequestInclude;

type RequestRow = Prisma.StockRequestGetPayload<{ include: typeof include }>;

const toResponse = (r: RequestRow, images: ProductImagesService) => ({
  id: r.id,
  product: images.view(r.product),
  quantity: r.quantity,
  note: r.note,
  project: r.project
    ? {
        ...r.project,
        capacityKw: r.project.capacityKw?.toNumber() ?? null,
      }
    : null,
  status: r.status,
  requestedBy: r.requestedBy,
  decidedBy: r.decidedBy,
  decidedAt: r.decidedAt,
  rejectReason: r.rejectReason,
  issuedAt: r.issuedAt,
  issuedBy: r.issuedBy,
  cancelledAt: r.cancelledAt,
  createdAt: r.createdAt,
});

const LINK = '/stock?tab=requests';
/** One request's "new request" notification link (still the requests tab). */
const requestLink = (id: number) => `${LINK}&request=${id}`;

// "12 copë Panel solar monokristalor 550 W"
const what = (r: RequestRow) =>
  `${qty(r.quantity, r.product.unit)} ${r.product.name}`;

type Tx = Prisma.TransactionClient;

// Request flow: PENDING -> APPROVED (reserved) -> ISSUED (left the warehouse),
// or REJECTED / CANCELLED. Every step that touches stock locks the product
// row first, so two managers approving at once can't reserve the same units.
@Injectable()
export class StockRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
    private readonly notifications: NotificationsService,
    private readonly images: ProductImagesService,
  ) {}

  private readonly view = (row: RequestRow) => toResponse(row, this.images);

  /** PENDING first (oldest first: who has waited longest), then the rest newest first. */
  async findAll(status?: StockRequestStatus, projectId?: number) {
    const requests = await this.prisma.stockRequest.findMany({
      where: { status, projectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include,
    });
    const pending = requests
      .filter((r) => r.status === StockRequestStatus.PENDING)
      .reverse();
    const rest = requests.filter(
      (r) => r.status !== StockRequestStatus.PENDING,
    );
    return [...pending, ...rest].map(this.view);
  }

  /** Any selection, newest first (e.g. one user's requests). */
  async findWhere(where: Prisma.StockRequestWhereInput) {
    const requests = await this.prisma.stockRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include,
    });
    return requests.map(this.view);
  }

  async create(dto: CreateStockRequestDto, userId: number) {
    const [request] = await this.createMany([dto], userId);
    return request;
  }

  /**
   * Several requests at once (the engineer's "Kërko material"), all or
   * none; the managers get one notification per request.
   */
  async createMany(dtos: CreateStockRequestDto[], userId: number) {
    const productIds = [...new Set(dtos.map((d) => d.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, archivedAt: true },
    });
    const archived = products.find((p) => p.archivedAt !== null);
    if (archived) {
      throw new BadRequestException(
        `${archived.name} është arkivuar dhe nuk mund të kërkohet.`,
      );
    }
    const missing = productIds.find((id) => !products.some((p) => p.id === id));
    if (missing !== undefined) {
      throw new BadRequestException(`Produkti ${missing} nuk ekziston`);
    }
    const projectIds = [
      ...new Set(
        dtos.map((d) => d.projectId).filter((id): id is number => id != null),
      ),
    ];
    for (const projectId of projectIds) {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!project) {
        throw new BadRequestException(`Projekti ${projectId} nuk ekziston`);
      }
    }

    const requests = await this.prisma.$transaction(async (tx) => {
      const created: RequestRow[] = [];
      for (const dto of dtos) {
        const row = await tx.stockRequest.create({
          data: {
            productId: dto.productId,
            quantity: dto.quantity,
            projectId: dto.projectId ?? null,
            note: trimToNull(dto.note) ?? null,
            requestedById: userId,
          },
          include,
        });
        await this.notifications.notifyStockManagers(
          tx,
          {
            type: 'STOCK_REQUEST_NEW',
            title: `${row.requestedBy.fullName} kërkon ${what(row)}`,
            body: row.project?.title ?? null,
            // Its own link, so the answer can mark it read (settled()).
            link: requestLink(row.id),
          },
          userId,
        );
        created.push(row);
      }
      for (const projectId of projectIds) {
        await syncMaterialChecklist(tx, projectId, userId);
      }
      return created;
    });
    return requests.map(this.view);
  }

  async approve(id: number, userId: number) {
    const request = await this.prisma.$transaction(async (tx) => {
      const current = await this.get(tx, id);
      await this.ledger.lock(tx, [current.productId]);
      // Read again under the lock: someone may have decided it meanwhile.
      const locked = await this.get(tx, id);
      if (locked.status !== StockRequestStatus.PENDING) {
        throw new BadRequestException('Kërkesa nuk është më në pritje');
      }
      const state = await this.ledger.state(tx, locked.productId);
      if (locked.quantity > state.free) {
        throw new ConflictException(
          `Nuk ka mjaftueshëm sasi të lirë (të lira: ${qty(state.free, state.unit)})`,
        );
      }
      const updated = await tx.stockRequest.update({
        where: { id },
        data: {
          status: StockRequestStatus.APPROVED,
          decidedById: userId,
          decidedAt: new Date(),
        },
        include,
      });
      const approved = {
        type: 'STOCK_REQUEST_APPROVED',
        title: `Kërkesa u miratua: ${what(updated)}`,
        body: updated.project?.title ?? null,
      };
      await this.settled(tx, id);
      await this.notifyRequester(tx, updated, userId, approved);
      await this.afterProjectChange(tx, updated, userId, approved);
      return updated;
    });
    return this.view(request);
  }

  async reject(id: number, dto: RejectStockRequestDto, userId: number) {
    const reason = dto.reason.trim();
    if (!reason) throw new BadRequestException('Shkruani arsyen e refuzimit');
    const request = await this.prisma.$transaction(async (tx) => {
      // Only moves if still PENDING, so a concurrent approval wins cleanly.
      const { count } = await tx.stockRequest.updateMany({
        where: { id, status: StockRequestStatus.PENDING },
        data: {
          status: StockRequestStatus.REJECTED,
          decidedById: userId,
          decidedAt: new Date(),
          rejectReason: reason,
        },
      });
      if (count === 0) {
        await this.get(tx, id); // 404 if it doesn't exist
        throw new BadRequestException('Kërkesa nuk është më në pritje');
      }
      const updated = await this.get(tx, id);
      const rejected = {
        type: 'STOCK_REQUEST_REJECTED',
        title: `Kërkesa u refuzua: ${what(updated)}`,
        body: reason,
      };
      await this.settled(tx, id);
      await this.notifyRequester(tx, updated, userId, rejected);
      await this.afterProjectChange(tx, updated, userId, rejected);
      return updated;
    });
    return this.view(request);
  }

  /**
   * The material left the warehouse: OUT movement, reservation released.
   * A manager, or the requester confirming the pickup of their own request.
   */
  async issue(
    id: number,
    dto: IssueStockRequestDto,
    userId: number,
    role: StockRole,
  ) {
    const occurredAt = pastOrToday(dto.occurredAt);
    const isManager = hasStockRole(role, StockRole.MANAGER);
    const request = await this.prisma.$transaction(async (tx) => {
      const current = await this.get(tx, id);
      await this.ledger.lock(tx, [current.productId]);
      const locked = await this.get(tx, id);
      if (!isManager && locked.requestedById !== userId) {
        throw new ForbiddenException('Nuk keni leje për këtë veprim');
      }
      if (locked.status !== StockRequestStatus.APPROVED) {
        throw new BadRequestException(
          'Vetëm kërkesat e miratuara mund të dorëzohen',
        );
      }
      const before = await this.ledger.state(tx, locked.productId);
      const updated = await tx.stockRequest.update({
        where: { id },
        data: {
          status: StockRequestStatus.ISSUED,
          issuedById: userId,
          issuedAt: new Date(),
        },
        include,
      });
      await this.ledger.record(tx, {
        productId: locked.productId,
        type: StockMovementType.OUT,
        quantity: -locked.quantity,
        occurredAt,
        note: locked.note,
        projectId: locked.projectId,
        requestId: locked.id,
        userId,
      });
      await this.ledger.notifyIfDropped(tx, before, userId);
      const issued = {
        type: 'STOCK_REQUEST_ISSUED',
        title: `Materiali u dorëzua: ${what(updated)}`,
        body: updated.project?.title ?? null,
      };
      await this.notifyRequester(tx, updated, userId, issued);
      await this.afterProjectChange(tx, updated, userId, issued);
      // The requester took it themselves: the managers learn it left.
      if (!isManager) {
        await this.notifications.notifyStockManagers(
          tx,
          {
            type: 'STOCK_REQUEST_PICKED_UP',
            title: `${updated.requestedBy.fullName} mori nga depoja ${what(updated)}`,
            body: updated.project?.title ?? null,
            link: LINK,
          },
          userId,
        );
      }
      return updated;
    });
    return this.view(request);
  }

  /** Requester: own PENDING only. Manager/admin: any PENDING or APPROVED. */
  async cancel(id: number, userId: number, role: StockRole) {
    const isManager = hasStockRole(role, StockRole.MANAGER);
    const request = await this.prisma.$transaction(async (tx) => {
      const current = await this.get(tx, id);
      await this.ledger.lock(tx, [current.productId]);
      const locked = await this.get(tx, id);
      if (!isManager && locked.requestedById !== userId) {
        throw new ForbiddenException('Nuk keni leje për këtë veprim');
      }
      const allowed: StockRequestStatus[] = isManager
        ? [StockRequestStatus.PENDING, StockRequestStatus.APPROVED]
        : [StockRequestStatus.PENDING];
      if (!allowed.includes(locked.status)) {
        throw new BadRequestException(
          locked.status === StockRequestStatus.APPROVED
            ? 'Kërkesa është miratuar tashmë. Vetëm menaxheri i stokut mund ta anulojë.'
            : 'Kërkesa nuk mund të anulohet në këtë gjendje',
        );
      }
      const cancelled = await tx.stockRequest.update({
        where: { id },
        data: { status: StockRequestStatus.CANCELLED, cancelledAt: new Date() },
        include,
      });
      await this.settled(tx, id);
      // The rest may now all be approved or out of the warehouse.
      if (cancelled.projectId) {
        await syncMaterialChecklist(tx, cancelled.projectId, userId);
      }
      return cancelled;
    });
    return this.view(request);
  }

  // ---------- Helpers ----------

  private async get(tx: Tx, id: number) {
    const request = await tx.stockRequest.findUnique({
      where: { id },
      include,
    });
    if (!request) throw new NotFoundException('Kërkesa nuk u gjet');
    return request;
  }

  /**
   * A request got its answer (or was cancelled): the managers' "X kërkon
   * …" notification has nothing left to do, so it counts as read — the
   * bell shows only what still waits.
   */
  private settled(tx: Tx, requestId: number) {
    return tx.notification.updateMany({
      where: { link: requestLink(requestId), readAt: null },
      data: { readAt: new Date() },
    });
  }

  /**
   * A project's request was decided or left the warehouse: tick the
   * project's "Materiali" list, and tell the project's manager (unless
   * they are the requester, already told, or did it themselves).
   */
  private async afterProjectChange(
    tx: Tx,
    request: RequestRow,
    actorId: number,
    input: { type: string; title: string; body: string | null },
  ) {
    if (!request.projectId) return;
    await syncMaterialChecklist(tx, request.projectId, actorId);
    const managerId = await projectManagerUserId(tx, request.projectId);
    if (
      managerId === null ||
      managerId === actorId ||
      managerId === request.requestedBy.id
    ) {
      return;
    }
    await this.notifications.notify(tx, [managerId], {
      ...input,
      // The project's name first, then e.g. the reason of a refusal.
      body:
        [request.project?.title, input.body]
          .filter((v, i, all) => v && all.indexOf(v) === i)
          .join(' · ') || null,
      link: `/projects/${request.projectId}?tab=material`,
    });
  }

  // Nobody is told about their own action (a manager deciding their own request).
  private async notifyRequester(
    tx: Tx,
    request: RequestRow,
    actorId: number,
    input: { type: string; title: string; body: string | null },
  ) {
    if (request.requestedBy.id === actorId) return;
    await this.notifications.notify(tx, [request.requestedBy.id], {
      ...input,
      link: LINK,
    });
  }
}
