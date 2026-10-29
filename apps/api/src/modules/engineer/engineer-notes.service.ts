import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import { CreateEngineerNoteDto, UpdateEngineerNoteDto } from './dto/note.dto';

export const MAX_NOTE_PHOTOS = 10;
const URL_PURPOSE = 'engineer-note-photo';
const URL_TTL_SECONDS = 12 * 60 * 60;
const EMPTY_MESSAGE = 'Shkruani shënimin ose shtoni një foto';
const PHOTO_MESSAGE = 'Fotot duhet të jenë imazhe (JPG, PNG, WEBP ose HEIC)';
const TOO_MANY = `Një shënim mund të ketë deri në ${MAX_NOTE_PHOTOS} foto`;

const photoDir = (noteId: number) => `engineer-notes/${noteId}`;

const NOTE_SELECT = {
  id: true,
  title: true,
  body: true,
  pinned: true,
  createdAt: true,
  updatedAt: true,
  project: { select: { id: true, title: true } },
  photos: { select: { id: true }, orderBy: { id: 'asc' } },
} satisfies Prisma.EngineerNoteSelect;

type NoteRow = Prisma.EngineerNoteGetPayload<{ select: typeof NOTE_SELECT }>;

/** A blank title is no title. */
const cleanTitle = (title?: string | null) => title?.trim() || null;

// The engineer's notebook: each person sees and changes only their own
// notes. Pinned first, then the most recently changed. A note has text,
// photos (camera or gallery, under engineer-notes/{id}/), or both.
@Injectable()
export class EngineerNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  async findAll(userId: number, search?: string) {
    const q = search?.trim();
    const rows = await this.prisma.engineerNote.findMany({
      where: {
        userId,
        ...(q && {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { body: { contains: q, mode: 'insensitive' } },
            { project: { title: { contains: q, mode: 'insensitive' } } },
          ],
        }),
      },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
      select: NOTE_SELECT,
    });
    return rows.map((row) => this.view(row));
  }

  async create(
    dto: CreateEngineerNoteDto,
    photos: Express.Multer.File[],
    userId: number,
  ) {
    let noteId: number | null = null;
    try {
      const body = dto.body?.trim() ?? '';
      if (!body && photos.length === 0) {
        throw new BadRequestException(EMPTY_MESSAGE);
      }
      if (photos.length > MAX_NOTE_PHOTOS) {
        throw new BadRequestException(TOO_MANY);
      }
      await this.assertProject(dto.projectId);
      const row = await this.prisma.$transaction(async (tx) => {
        const note = await tx.engineerNote.create({
          data: {
            userId,
            title: cleanTitle(dto.title),
            body,
            pinned: dto.pinned ?? false,
            projectId: dto.projectId ?? null,
          },
          select: { id: true },
        });
        noteId = note.id;
        await this.storePhotos(tx, note.id, photos);
        return tx.engineerNote.findUniqueOrThrow({
          where: { id: note.id },
          select: NOTE_SELECT,
        });
      });
      return this.view(row);
    } catch (error) {
      // The note was rolled back; its photos must go too.
      if (noteId !== null) await this.files.removeDir(photoDir(noteId));
      throw error;
    } finally {
      await this.files.discardUploads(photos);
    }
  }

  async update(id: number, dto: UpdateEngineerNoteDto, userId: number) {
    const note = await this.findOwn(id, userId);
    if (
      dto.body !== undefined &&
      !dto.body.trim() &&
      note._count.photos === 0
    ) {
      throw new BadRequestException(EMPTY_MESSAGE);
    }
    await this.assertProject(dto.projectId);
    const row = await this.prisma.engineerNote.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: cleanTitle(dto.title) }),
        ...(dto.body !== undefined && { body: dto.body.trim() }),
        ...(dto.pinned !== undefined && { pinned: dto.pinned }),
        ...(dto.projectId !== undefined && { projectId: dto.projectId }),
      },
      select: NOTE_SELECT,
    });
    return this.view(row);
  }

  async remove(id: number, userId: number) {
    await this.findOwn(id, userId);
    await this.prisma.engineerNote.delete({ where: { id } });
    await this.files.removeDir(photoDir(id));
  }

  // ---------- Photos ----------

  async addPhotos(id: number, photos: Express.Multer.File[], userId: number) {
    try {
      const note = await this.findOwn(id, userId);
      if (photos.length === 0) {
        throw new BadRequestException('Zgjidhni të paktën një foto');
      }
      if (note._count.photos + photos.length > MAX_NOTE_PHOTOS) {
        throw new BadRequestException(TOO_MANY);
      }
      const stored: string[] = [];
      try {
        const row = await this.prisma.$transaction(async (tx) => {
          stored.push(...(await this.storePhotos(tx, id, photos)));
          // Touch the note, so it moves to the top of the list.
          return tx.engineerNote.update({
            where: { id },
            data: { updatedAt: new Date() },
            select: NOTE_SELECT,
          });
        });
        return this.view(row);
      } catch (error) {
        await Promise.all(stored.map((path) => this.files.remove(path)));
        throw error;
      }
    } finally {
      await this.files.discardUploads(photos);
    }
  }

  async removePhoto(id: number, photoId: number, userId: number) {
    const note = await this.findOwn(id, userId);
    const photo = await this.prisma.engineerNotePhoto.findFirst({
      where: { id: photoId, noteId: id },
      select: { storagePath: true },
    });
    if (!photo) throw new NotFoundException('Fotoja nuk u gjet');
    if (!note.body && note._count.photos === 1) {
      throw new BadRequestException(
        'Kjo është fotoja e vetme e shënimit: shkruani diçka ose fshijeni shënimin.',
      );
    }
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.engineerNotePhoto.delete({ where: { id: photoId } });
      return tx.engineerNote.update({
        where: { id },
        data: { updatedAt: new Date() },
        select: NOTE_SELECT,
      });
    });
    await this.files.remove(photo.storagePath);
    return this.view(row);
  }

  verifyPhoto(photoId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, photoId, exp, sig);
  }

  async photoContent(photoId: number) {
    const photo = await this.prisma.engineerNotePhoto.findUnique({
      where: { id: photoId },
      select: { storagePath: true, mime: true },
    });
    if (!photo) throw new NotFoundException('Fotoja nuk u gjet');
    const { stream, size } = await this.files.open(photo.storagePath);
    return { stream, size, mimeType: photo.mime };
  }

  // ---------- Helpers ----------

  /** Checks each photo by its content and moves it into the note's folder. */
  private async storePhotos(
    tx: Prisma.TransactionClient,
    noteId: number,
    photos: Express.Multer.File[],
  ) {
    const paths: string[] = [];
    for (const file of photos) {
      const stored = await this.files.storeImageIn(
        photoDir(noteId),
        file,
        PHOTO_MESSAGE,
      );
      paths.push(stored.storagePath);
      await tx.engineerNotePhoto.create({
        data: {
          noteId,
          storagePath: stored.storagePath,
          mime: stored.mimeType,
          size: stored.size,
        },
      });
    }
    return paths;
  }

  /** The note as the app gets it: each photo as a signed link. */
  private view({ photos, ...note }: NoteRow) {
    return {
      ...note,
      photos: photos.map(({ id }) => ({ id, url: this.photoUrl(id) })),
    };
  }

  private photoUrl(photoId: number) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    return `/engineer/notes/photos/${photoId}/content?${this.signer.query(URL_PURPOSE, photoId, exp)}`;
  }

  // Someone else's note answers 404, like one that doesn't exist.
  private async findOwn(id: number, userId: number) {
    const note = await this.prisma.engineerNote.findFirst({
      where: { id, userId },
      select: { id: true, body: true, _count: { select: { photos: true } } },
    });
    if (!note) throw new NotFoundException('Shënimi nuk u gjet');
    return note;
  }

  private async assertProject(projectId?: number | null) {
    if (projectId == null) return;
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      throw new BadRequestException(`Projekti ${projectId} nuk ekziston`);
    }
  }
}
