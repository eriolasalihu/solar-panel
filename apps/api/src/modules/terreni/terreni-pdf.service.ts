import { Injectable, Logger } from '@nestjs/common';
import type { Readable } from 'stream';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import type { ReportSheet } from './shared/terreni-types';
import { TerreniArchiveService } from './terreni-archive.service';
import {
  buildDayPdf,
  buildReportPdf,
  dayPdfFileName,
  reportPdfFileName,
  type PdfSheet,
} from './terreni-report-pdf';
import { TerreniSheetService } from './terreni-sheet.service';
import type { TerreniContext } from './terreni.guard';

/** A photo larger than this is left out of the PDF (keeps the file sane). */
const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

const toBuffer = async (stream: Readable) => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    size += b.length;
    if (size > MAX_PHOTO_BYTES) {
      stream.destroy();
      return null;
    }
    chunks.push(b);
  }
  return Buffer.concat(chunks);
};

// GET …/reports/:id/pdf and …/archive/day/pdf (SPEC §6.6): the sheet(s)
// with the photo bytes read from storage.
@Injectable()
export class TerreniPdfService {
  private readonly log = new Logger(TerreniPdfService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ProjectFilesStorage,
    private readonly sheets: TerreniSheetService,
    private readonly archive: TerreniArchiveService,
  ) {}

  /** One report; the sheet's access rules apply (a reporter: only his own). */
  async report(reportId: string, actor: TerreniContext) {
    const sheet = await this.sheets.sheet(reportId, actor);
    const buffer = await buildReportPdf(await this.withPhotos(sheet));
    return { buffer, filename: reportPdfFileName(sheet) };
  }

  /** One archive day: the day, then every report's sheet. */
  async day(date: string, actor: TerreniContext) {
    const day = await this.archive.day(date);
    const ids = [
      ...day.projects.flatMap((p) => p.reports.map((r) => r.id)),
      ...day.missing.flatMap((m) => (m.report ? [m.report.id] : [])),
    ];
    const sheets: PdfSheet[] = [];
    for (const id of ids) {
      sheets.push(await this.withPhotos(await this.sheets.sheet(id, actor)));
    }
    const buffer = await buildDayPdf(day, sheets);
    return { buffer, filename: dayPdfFileName(day.date) };
  }

  private async withPhotos(sheet: ReportSheet): Promise<PdfSheet> {
    const ids = sheet.report.photos.filter((p) => p.uploaded).map((p) => p.id);
    const rows = ids.length
      ? await this.prisma.terreniReportPhoto.findMany({
          where: { id: { in: ids } },
          select: { id: true, storagePath: true, size: true },
        })
      : [];
    const photos = new Map<number, Buffer | null>();
    for (const row of rows) {
      if (!row.storagePath || (row.size ?? 0) > MAX_PHOTO_BYTES) {
        photos.set(row.id, null);
        continue;
      }
      try {
        const file = await this.storage.open(row.storagePath);
        photos.set(row.id, await toBuffer(file.stream));
      } catch (err) {
        this.log.warn(`PDF: photo ${row.id} not readable: ${String(err)}`);
        photos.set(row.id, null);
      }
    }
    return { sheet, photos };
  }
}
