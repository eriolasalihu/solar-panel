import { Injectable } from '@nestjs/common';
import { FieldFileKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  ProductImagesService,
  productRefSelect,
} from '../stock/product-images.service';
import { UrlSigner } from '../../integrations/storage/url-signer';
import { FIELD_PHASE_BY_KEY } from './field-process';
import { ReportChange } from './field-report-changes';

export const FIELD_FILE_PURPOSE = 'field-file';
const URL_TTL_SECONDS = 12 * 60 * 60; // like the project files

/** UPLOADS_DIR-relative folder of one report's files. */
export const reportDir = (reportId: number) => `field/${reportId}`;

const person = { select: { id: true, fullName: true } };

export const reportInclude = {
  project: { select: { id: true, title: true } },
  reviewedBy: person,
  submittedBy: {
    select: {
      id: true,
      fullName: true,
      kind: true,
      contractor: { select: { id: true, name: true } },
    },
  },
  files: { orderBy: { id: 'asc' } },
} satisfies Prisma.FieldReportInclude;

export type ReportRow = Prisma.FieldReportGetPayload<{
  include: typeof reportInclude;
}>;

export interface NeedLine {
  productId: number;
  quantity: number;
}

export interface HistoryEntry {
  at: string;
  by: { id: number; fullName: string };
  status: string;
  action:
    | 'SUBMITTED'
    | 'EDITED'
    | 'RESUBMITTED'
    | 'APPROVED'
    | 'RETURNED'
    | 'REOPENED';
  note: string | null;
  revision: number;
  /** EDITED / RESUBMITTED: each field that changed, before → after. */
  changes?: ReportChange[];
}

const dec = (d: Prisma.Decimal | null) => (d === null ? null : d.toNumber());
const day = (d: Date) => d.toISOString().slice(0, 10);

// The FieldReport as every endpoint returns it (contract §7), with signed
// links for the photos, files and voice message.
@Injectable()
export class FieldReportViews {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: UrlSigner,
    private readonly images: ProductImagesService,
  ) {}

  fileUrl(fileId: number) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    return `/field/files/${fileId}/content?${this.signer.query(FIELD_FILE_PURPOSE, fileId, exp)}`;
  }

  verifyFile(fileId: number, exp?: string, sig?: string) {
    return this.signer.verify(FIELD_FILE_PURPOSE, fileId, exp, sig);
  }

  async one(row: ReportRow) {
    const [view] = await this.many([row]);
    return view;
  }

  async many(rows: ReportRow[]) {
    const productIds = [
      ...new Set(
        rows.flatMap((r) =>
          ((r.needLines as unknown as NeedLine[] | null) ?? []).map(
            (l) => l.productId,
          ),
        ),
      ),
    ];
    const products = productIds.length
      ? await this.prisma.product.findMany({
          where: { id: { in: productIds } },
          select: productRefSelect,
        })
      : [];
    // The stock requests made from the reports' needs, with where they stand.
    const requestIds = [...new Set(rows.flatMap((r) => r.stockRequestIds))];
    const requests = requestIds.length
      ? await this.prisma.stockRequest.findMany({
          where: { id: { in: requestIds } },
          select: {
            id: true,
            status: true,
            quantity: true,
            rejectReason: true,
            product: { select: { name: true, unit: true } },
          },
        })
      : [];
    const requestById = new Map(requests.map((q) => [q.id, q]));
    const productById = new Map(
      products.map((p) => {
        const v = this.images.view(p);
        return [
          p.id,
          { id: v.id, name: v.name, unit: v.unit, imageUrl: v.imageUrl },
        ];
      }),
    );
    return rows.map((r) => this.view(r, productById, requestById));
  }

  private view(
    r: ReportRow,
    productById: Map<
      number,
      { id: number; name: string; unit: string; imageUrl: string | null }
    >,
    requestById: Map<
      number,
      {
        id: number;
        status: string;
        quantity: number;
        rejectReason: string | null;
        product: { name: string; unit: string };
      }
    > = new Map(),
  ) {
    const template = FIELD_PHASE_BY_KEY[r.phase];
    const photo = (f: ReportRow['files'][number]) => ({
      id: f.id,
      url: this.fileUrl(f.id),
      fieldKey: f.fieldKey,
      takenAt: f.takenAt,
      lat: dec(f.lat),
      lng: dec(f.lng),
    });
    const voice = r.files.find((f) => f.kind === FieldFileKind.VOICE);
    const lines = (r.needLines as unknown as NeedLine[] | null) ?? [];
    return {
      id: r.id,
      project: r.project,
      phase: r.phase,
      phaseNumber: template.number,
      phaseTitle: template.title,
      date: day(r.date),
      zone: r.zone ?? null,
      workDone: r.workDone,
      progressQty: dec(r.progressQty),
      progressUnit: template.progress.unit,
      values: r.values,
      problems: r.problems,
      needs: r.needs,
      needLines: lines.map((l) => ({
        product: productById.get(l.productId) ?? {
          id: l.productId,
          name: `Produkti ${l.productId}`,
          unit: 'PIECE',
          imageUrl: null,
        },
        quantity: l.quantity,
      })),
      stockRequestIds: r.stockRequestIds,
      // Where each of those requests stands (approved, out, refused…).
      stockRequests: r.stockRequestIds.flatMap((id) => {
        const q = requestById.get(id);
        return q
          ? [
              {
                id: q.id,
                status: q.status,
                quantity: q.quantity,
                rejectReason: q.rejectReason,
                product: q.product,
              },
            ]
          : [];
      }),
      planTomorrow: r.planTomorrow,
      status: r.status,
      revision: r.revision,
      reviewNote: r.reviewNote,
      reviewedBy: r.reviewedBy,
      reviewedAt: r.reviewedAt,
      submittedBy: r.submittedBy,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      photos: r.files.filter((f) => f.kind === FieldFileKind.PHOTO).map(photo),
      problemPhotos: r.files
        .filter((f) => f.kind === FieldFileKind.PROBLEM_PHOTO)
        .map(photo),
      files: r.files
        .filter((f) => f.kind === FieldFileKind.FILE)
        .map((f) => ({
          id: f.id,
          url: this.fileUrl(f.id),
          name: f.name ?? 'skedar',
          mime: f.mime,
          fieldKey: f.fieldKey,
        })),
      voice: voice
        ? {
            id: voice.id,
            url: this.fileUrl(voice.id),
            durationSec: voice.durationSec,
          }
        : null,
      history: r.history,
    };
  }
}

export type FieldReportView = Awaited<ReturnType<FieldReportViews['one']>>;
