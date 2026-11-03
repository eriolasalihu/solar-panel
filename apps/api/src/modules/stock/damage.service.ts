import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DamageLocation,
  DamageStatus,
  Prisma,
  StockMovementType,
  StockRole,
} from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import {
  CreateDamageReportDto,
  DamageDecision,
  DecideDamageReportDto,
} from './dto/damage-report.dto';
import {
  ProductImagesService,
  productRefSelect,
} from './product-images.service';
import { ProductState, StockLedgerService } from './stock-ledger.service';
import { affectsStock } from './stock-quantities';
import { hasStockRole } from '../../middlewares/auth/stock-roles.guard';
import {
  DAMAGE_LOCATION_LABEL,
  DAMAGE_STATUS_LABEL,
  num,
  qty,
} from './stock.utils';

export const MAX_DAMAGE_PHOTOS = 6;
export const MAX_DAMAGE_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB each
const PHOTO_MESSAGE = 'Fotot duhet të jenë imazhe (JPG, PNG, WEBP ose HEIC)';
const URL_PURPOSE = 'damage-photo';
const URL_TTL_SECONDS = 12 * 60 * 60; // like the project files
const LINK = '/stock?tab=damaged';

const person = { select: { id: true, fullName: true } };

const include = {
  product: { select: productRefSelect },
  project: { select: { id: true, title: true } },
  shipment: { select: { id: true, name: true } },
  reportedBy: person,
  decidedBy: person,
  photos: {
    orderBy: { id: 'asc' },
    select: { id: true, mime: true },
  },
} satisfies Prisma.DamageReportInclude;

type ReportRow = Prisma.DamageReportGetPayload<{ include: typeof include }>;
type Tx = Prisma.TransactionClient;

interface ListFilters {
  status?: DamageStatus;
  productId?: number;
  projectId?: number;
}

const photoDir = (reportId: number) => `damage/${reportId}`;

// "Kthehet te furnitori: {note}" / "Shkruar si humbje: {note}", without
// saying it twice when the note already starts that way.
const movementNote = (decision: DamageDecision, note: string) => {
  const label =
    decision === DamageStatus.RETURNED
      ? 'Kthehet te furnitori'
      : 'Shkruar si humbje';
  return note.toLowerCase().startsWith(label.toLowerCase())
    ? note
    : `${label}: ${note}`;
};

// "2 set Konstruksion alumini, çati e pjerrët"
const what = (r: ReportRow) =>
  `${qty(r.quantity, r.product.unit)} ${r.product.name}`;

// Damaged goods ("Malli i dëmtuar"): anyone with REQUESTER+ reports with
// photos, a stock MANAGER decides. Units found in the warehouse's custody
// (ARRIVAL, WAREHOUSE) stop being free while the report waits (see
// heldQuantities()); a return or write-off then takes them out of the stock
// with a DAMAGED movement, a repair gives them back. TRANSPORT and SITE
// reports never touch the warehouse stock.
@Injectable()
export class DamageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
    private readonly notifications: NotificationsService,
    private readonly images: ProductImagesService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  // ---------- Reading ----------

  /** REPORTED first (oldest first: waiting longest), then the rest newest first. */
  async findAll({ status, productId, projectId }: ListFilters = {}) {
    const reports = await this.prisma.damageReport.findMany({
      where: { status, productId, projectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include,
    });
    const pending = reports
      .filter((r) => r.status === DamageStatus.REPORTED)
      .reverse();
    const rest = reports.filter((r) => r.status !== DamageStatus.REPORTED);
    return [...pending, ...rest].map((r) => this.view(r));
  }

  async findOne(id: number) {
    return this.view(await this.get(this.prisma, id));
  }

  // ---------- Report ----------

  async create(
    dto: CreateDamageReportDto,
    photos: Express.Multer.File[],
    userId: number,
  ) {
    if (photos.length > MAX_DAMAGE_PHOTOS) {
      throw new BadRequestException(
        `Mund të ngarkoni deri në ${MAX_DAMAGE_PHOTOS} foto`,
      );
    }
    const description = dto.description.trim();
    if (!description) {
      throw new BadRequestException('Përshkruani çka është dëmtuar');
    }
    if (dto.location === DamageLocation.SITE && dto.projectId == null) {
      throw new BadRequestException('Zgjidhni projektin ku u gjet dëmi');
    }
    const [product, project, shipment] = await Promise.all([
      this.prisma.product.findUnique({
        where: { id: dto.productId },
        select: { id: true },
      }),
      dto.projectId != null
        ? this.prisma.project.findUnique({
            where: { id: dto.projectId },
            select: { id: true },
          })
        : null,
      dto.shipmentId != null
        ? this.prisma.shipment.findUnique({
            where: { id: dto.shipmentId },
            select: { id: true },
          })
        : null,
    ]);
    if (!product) {
      throw new BadRequestException(`Produkti ${dto.productId} nuk ekziston`);
    }
    if (dto.projectId != null && !project) {
      throw new BadRequestException(`Projekti ${dto.projectId} nuk ekziston`);
    }
    if (dto.shipmentId != null && !shipment) {
      throw new BadRequestException(`Dërgesa ${dto.shipmentId} nuk ekziston`);
    }

    const inWarehouse = affectsStock(dto.location);
    let reportId: number | null = null;
    try {
      const report = await this.prisma.$transaction(
        async (tx) => {
          let before: ProductState | null = null;
          if (inWarehouse) {
            // Like every stock change: lock, then read the numbers.
            await this.ledger.lock(tx, [dto.productId]);
            const state = await this.ledger.state(tx, dto.productId);
            before = state;
            if (dto.quantity > state.free) {
              throw new ConflictException(
                `Në depo nuk ka kaq copë të lira për t'i shënuar si të dëmtuara (të lira: ${num(state.free)}).`,
              );
            }
          }
          const created = await tx.damageReport.create({
            data: {
              productId: dto.productId,
              quantity: dto.quantity,
              location: dto.location,
              description,
              projectId: dto.projectId ?? null,
              shipmentId: dto.shipmentId ?? null,
              reportedById: userId,
            },
            select: { id: true },
          });
          reportId = created.id;
          // The photos go into damage/{id}/ (content check, ≤ 10 MB each).
          for (const file of photos) {
            const stored = await this.files.storeImageIn(
              photoDir(created.id),
              file,
              PHOTO_MESSAGE,
            );
            await tx.damagePhoto.create({
              data: {
                reportId: created.id,
                storagePath: stored.storagePath,
                mime: stored.mimeType,
                size: stored.size,
              },
            });
          }
          const row = await this.get(tx, created.id);
          await this.notifications.notifyStockManagers(
            tx,
            {
              type: 'DAMAGE_REPORTED',
              title: `${row.reportedBy.fullName} raportoi ${what(row)} të dëmtuara`,
              body: `${DAMAGE_LOCATION_LABEL[row.location]}${
                row.project ? ` · ${row.project.title}` : ''
              } · ${description}`,
              link: LINK,
            },
            userId,
          );
          // Free stock may have dropped under the minimum.
          if (before) await this.ledger.notifyIfDropped(tx, before, userId);
          if (row.project && !inWarehouse) {
            // A line in the project's history (as logActivity() writes it).
            await tx.projectActivity.create({
              data: {
                projectId: row.project.id,
                userId,
                text: `U raportua mall i dëmtuar: ${what(row)} (${DAMAGE_LOCATION_LABEL[row.location].toLowerCase()}) — ${description}`,
              },
            });
          }
          return row;
        },
        { timeout: 30_000 },
      );
      return this.view(report);
    } catch (error) {
      // The report was rolled back: no photo may stay behind.
      if (reportId !== null) {
        await this.files.removeDir(photoDir(reportId)).catch(() => undefined);
      }
      throw error;
    }
  }

  // ---------- Decision ----------

  async decide(id: number, dto: DecideDamageReportDto, userId: number) {
    const note = dto.note?.trim() || null;
    const decision: DamageDecision = dto.decision;
    if (decision !== DamageStatus.REPAIRED && !note) {
      throw new BadRequestException('Shkruani arsyen ose shënimin e vendimit.');
    }
    const report = await this.prisma.$transaction(async (tx) => {
      const current = await this.get(tx, id);
      await this.ledger.lock(tx, [current.productId]);
      // Read again under the lock: someone may have decided it meanwhile.
      const locked = await this.get(tx, id);
      if (locked.status !== DamageStatus.REPORTED) {
        throw new BadRequestException('Për këtë raport është vendosur tashmë.');
      }
      // Returned or written off from the warehouse: the units leave the
      // stock now (the "damaged" hold ends with the status change below).
      if (decision !== DamageStatus.REPAIRED && affectsStock(locked.location)) {
        await this.ledger.record(tx, {
          productId: locked.productId,
          type: StockMovementType.DAMAGED,
          quantity: -locked.quantity,
          note: movementNote(decision, note!),
          projectId: locked.projectId,
          shipmentId: locked.shipmentId,
          userId,
        });
      }
      const updated = await tx.damageReport.update({
        where: { id },
        data: {
          status: decision,
          decisionNote: note,
          decidedById: userId,
          decidedAt: new Date(),
        },
        include,
      });
      // Nobody is told about their own decision.
      if (updated.reportedById !== userId) {
        await this.notifications.notify(tx, [updated.reportedById], {
          type: 'DAMAGE_DECIDED',
          title: `Vendim për mallin e dëmtuar: ${DAMAGE_STATUS_LABEL[decision]}`,
          body: note ? `${what(updated)} · ${note}` : what(updated),
          link: LINK,
        });
      }
      return updated;
    });
    return this.view(report);
  }

  // ---------- Delete ----------

  /**
   * The reporter while it waits for a decision, or a stock ADMIN (any time;
   * a DAMAGED movement already written stays in the ledger). Releases the
   * damaged units and deletes the photos.
   */
  async remove(id: number, userId: number, role: StockRole) {
    const isAdmin = hasStockRole(role, StockRole.ADMIN);
    const report = await this.get(this.prisma, id);
    if (!isAdmin) {
      if (report.reportedById !== userId) {
        throw new ForbiddenException('Nuk keni leje për këtë veprim');
      }
      if (report.status !== DamageStatus.REPORTED) {
        throw new BadRequestException(
          'Raporti nuk mund të fshihet: për të është vendosur tashmë.',
        );
      }
    }
    // Only if still as checked (a decision meanwhile wins).
    const { count } = await this.prisma.damageReport.deleteMany({
      where: { id, ...(!isAdmin && { status: DamageStatus.REPORTED }) },
    });
    if (count === 0) {
      throw new BadRequestException(
        'Raporti nuk mund të fshihet: për të është vendosur tashmë.',
      );
    }
    await this.files.removeDir(photoDir(id)).catch(() => undefined);
    return { ...this.view(report), photos: [] };
  }

  /** After deleting reports by other means (e.g. the demo): their photo folders. */
  async removeFolders(reportIds: number[]) {
    for (const id of reportIds) {
      await this.files.removeDir(photoDir(id)).catch(() => undefined);
    }
  }

  // ---------- Photos ----------

  verifyPhoto(photoId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, photoId, exp, sig);
  }

  async photoContent(photoId: number) {
    const photo = await this.prisma.damagePhoto.findUnique({
      where: { id: photoId },
      select: { storagePath: true, mime: true },
    });
    if (!photo) throw new NotFoundException('Fotoja nuk u gjet');
    const { stream, size } = await this.files.open(photo.storagePath);
    return { stream, size, mimeType: photo.mime };
  }

  private photoUrl(photoId: number) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    return `/stock/damage/photos/${photoId}/content?${this.signer.query(URL_PURPOSE, photoId, exp)}`;
  }

  // ---------- Helpers ----------

  private async get(db: Tx, id: number) {
    const report = await db.damageReport.findUnique({ where: { id }, include });
    if (!report) throw new NotFoundException('Raporti nuk u gjet');
    return report;
  }

  private view(r: ReportRow) {
    const product = this.images.view(r.product);
    return {
      id: r.id,
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        unit: product.unit,
        imageUrl: product.imageUrl,
        imageCredit: product.imageCredit,
      },
      quantity: r.quantity,
      location: r.location,
      description: r.description,
      project: r.project,
      shipment: r.shipment,
      status: r.status,
      decisionNote: r.decisionNote,
      reportedBy: r.reportedBy,
      decidedBy: r.decidedBy,
      decidedAt: r.decidedAt,
      createdAt: r.createdAt,
      photos: r.photos.map((p) => ({
        id: p.id,
        url: this.photoUrl(p.id),
        mime: p.mime,
      })),
      affectsStock: affectsStock(r.location),
    };
  }
}
