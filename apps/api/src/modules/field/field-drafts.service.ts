import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { undoContext } from '../undo/undo-context';
import { SaveDraftDto } from './dto/draft.dto';

/** A draft holds the form's text; photos stay on the phone. */
export const MAX_DRAFT_BYTES = 64 * 1024;
/** Drafts nobody touched for this long are removed. */
export const DRAFT_KEEP_DAYS = 30;

type DraftRow = Prisma.FieldReportDraftGetPayload<object>;

// Server copies of the phone's report drafts (contract: "Server drafts"),
// one per (user, key). They are scratch data, not user actions: they are
// never recorded for undo (see UNDO_SKIPPED_PATHS and removeKeys below).
@Injectable()
export class FieldDraftsService {
  private readonly logger = new Logger(FieldDraftsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(userId: number) {
    await this.prune();
    const rows = await this.prisma.fieldReportDraft.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((r) => this.view(r));
  }

  async save(userId: number, dto: SaveDraftDto) {
    const json = JSON.stringify(dto.data);
    if (Buffer.byteLength(json, 'utf8') > MAX_DRAFT_BYTES) {
      throw new BadRequestException(
        'Drafti është shumë i madh (deri në 64 KB tekst).',
      );
    }
    const data = JSON.parse(json) as Prisma.InputJsonValue;
    const fields = {
      projectId: dto.projectId ?? null,
      reportId: dto.reportId ?? null,
      data,
    };
    const row = await this.prisma.fieldReportDraft.upsert({
      where: { userId_key: { userId, key: dto.key } },
      create: { userId, key: dto.key, ...fields },
      update: fields,
    });
    return this.view(row);
  }

  /** DELETE /field/my/drafts/:key — own only; a missing one is fine. */
  async remove(userId: number, key: string) {
    await this.prisma.fieldReportDraft.deleteMany({ where: { userId, key } });
  }

  /**
   * After a report was sent or edited: its drafts go. Run outside the undo
   * record, so undoing the report never brings a draft back.
   */
  async removeKeys(userId: number, keys: string[]) {
    await undoContext
      .exit(() =>
        this.prisma.fieldReportDraft.deleteMany({
          where: { userId, key: { in: keys } },
        }),
      )
      .catch((e) => this.logger.warn(`Drafts: ${String(e)}`));
  }

  private async prune() {
    const limit = new Date(Date.now() - DRAFT_KEEP_DAYS * 24 * 60 * 60 * 1000);
    await undoContext.exit(() =>
      this.prisma.fieldReportDraft.deleteMany({
        where: { updatedAt: { lt: limit } },
      }),
    );
  }

  private view(r: DraftRow) {
    return {
      key: r.key,
      projectId: r.projectId,
      reportId: r.reportId,
      data: (r.data ?? {}) as Record<string, unknown>,
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
