import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createReadStream, mkdirSync } from 'fs';
import { mkdir, open, readdir, rename, rm, stat, unlink } from 'fs/promises';
import { basename, extname, join, posix, relative, resolve, sep } from 'path';
import { R2Store } from '../uploads/r2-store';
import { UrlSigner } from '../uploads/url-signer';

export const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per file
export const MAX_REPORT_PHOTOS = 10;
const URL_TTL_SECONDS = 12 * 60 * 60; // signed links are valid 12 h
/**
 * Removed files stay in the disk trash this long, so an undo (7 days) or a
 * restore from the trash "Koshi" (30 days) can bring them back; one spare day.
 */
export const TRASH_KEEP_DAYS = 31;
const TRASH_DIR = '.trash';
const URL_PURPOSE = 'project-file';

/** What a stored upload turned out to be (from its content, not its name). */
interface Detected {
  mimeType: string;
  ext: string;
  image: boolean;
}

const IMAGE_MESSAGE = 'Fotot duhet të jenë imazhe (JPG, PNG, WEBP ose HEIC)';
const TYPE_MESSAGE =
  'Lloji i skedarit nuk lejohet. Lejohen: foto (JPG, PNG, WEBP, HEIC), PDF, Word dhe Excel.';

const OFFICE = {
  doc: 'application/msword',
  xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis'];
const MIF_BRANDS = ['mif1', 'msf1'];

/**
 * Looks at the first bytes of the file. The client's MIME type and name are
 * only used to tell Word from Excel (both are ZIP or OLE containers inside).
 */
function detect(
  head: Buffer,
  claimedMime: string,
  name: string,
): Detected | null {
  const ascii = (from: number, to: number) =>
    head.subarray(from, to).toString('latin1');
  const ext = extname(name).toLowerCase().slice(1);

  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)
    return { mimeType: 'image/jpeg', ext: 'jpg', image: true };
  if (
    head
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return { mimeType: 'image/png', ext: 'png', image: true };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP')
    return { mimeType: 'image/webp', ext: 'webp', image: true };
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (HEIF_BRANDS.includes(brand))
      return { mimeType: 'image/heic', ext: 'heic', image: true };
    if (MIF_BRANDS.includes(brand))
      return claimedMime === 'image/heic' || ext === 'heic'
        ? { mimeType: 'image/heic', ext: 'heic', image: true }
        : { mimeType: 'image/heif', ext: 'heif', image: true };
  }
  if (ascii(0, 5) === '%PDF-')
    return { mimeType: 'application/pdf', ext: 'pdf', image: false };
  // Old Office (OLE compound file): .doc or .xls
  if (
    head
      .subarray(0, 8)
      .equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
  ) {
    if (claimedMime === OFFICE.doc || ext === 'doc')
      return { mimeType: OFFICE.doc, ext: 'doc', image: false };
    if (claimedMime === OFFICE.xls || ext === 'xls')
      return { mimeType: OFFICE.xls, ext: 'xls', image: false };
    return null;
  }
  // New Office (ZIP): .docx or .xlsx
  if (
    head[0] === 0x50 &&
    head[1] === 0x4b &&
    head[2] === 0x03 &&
    head[3] === 0x04
  ) {
    if (claimedMime === OFFICE.docx || ext === 'docx')
      return { mimeType: OFFICE.docx, ext: 'docx', image: false };
    if (claimedMime === OFFICE.xlsx || ext === 'xlsx')
      return { mimeType: OFFICE.xlsx, ext: 'xlsx', image: false };
    return null;
  }
  return null;
}

const AUDIO_MESSAGE =
  'Mesazhi me zë duhet të jetë audio (WEBM, M4A/MP4, AAC, MP3, OGG ose WAV)';

/**
 * Audio from a phone's recorder, by its first bytes: WebM/Matroska (Chrome,
 * Android), MP4/M4A (Safari, iPhone), AAC (ADTS), MP3, Ogg and WAV.
 */
function detectAudio(head: Buffer): Detected | null {
  const ascii = (from: number, to: number) =>
    head.subarray(from, to).toString('latin1');
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])))
    return { mimeType: 'audio/webm', ext: 'webm', image: false };
  // MP4 container; HEIF images share it, so their brands are refused.
  if (ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (HEIF_BRANDS.includes(brand) || MIF_BRANDS.includes(brand)) return null;
    return { mimeType: 'audio/mp4', ext: 'm4a', image: false };
  }
  if (ascii(0, 4) === 'OggS')
    return { mimeType: 'audio/ogg', ext: 'ogg', image: false };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE')
    return { mimeType: 'audio/wav', ext: 'wav', image: false };
  if (ascii(0, 3) === 'ID3')
    return { mimeType: 'audio/mpeg', ext: 'mp3', image: false };
  if (head[0] === 0xff) {
    // ADTS (AAC): 1111 1111 1111 x00x; MPEG audio frame: 111x xxxx, layer ≠ 0
    if ((head[1] & 0xf6) === 0xf0)
      return { mimeType: 'audio/aac', ext: 'aac', image: false };
    if ((head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0)
      return { mimeType: 'audio/mpeg', ext: 'mp3', image: false };
  }
  return null;
}

const DOCUMENT_MESSAGE =
  'Lloji i skedarit nuk lejohet. Lejohen: PDF, DWG, foto, Word dhe Excel.';

/** AutoCAD drawings: "AC10xx" (AC1015 = 2000 … AC1032 = 2018+). */
function detectDwg(head: Buffer): Detected | null {
  return /^AC10\d\d$/.test(head.subarray(0, 6).toString('latin1'))
    ? { mimeType: 'application/acad', ext: 'dwg', image: false }
    : null;
}

/**
 * The client's file name, for display only: never used in a path.
 * Browsers send UTF-8 but multer reads the header as latin1, so "Ç" arrives
 * as "Ã\u0087"; undo that when the bytes are valid UTF-8.
 */
export function displayName(original: string) {
  let name = original;
  const utf8 = Buffer.from(original, 'latin1').toString('utf8');
  if (utf8 !== original && !utf8.includes('�')) name = utf8;
  name = basename(name.replace(/\\/g, '/'))
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return (name || 'skedar').slice(0, 200);
}

const projectDir = (projectId: number) => join('projects', String(projectId));

export interface StoredFile {
  name: string;
  mimeType: string;
  size: number;
  storagePath: string; // relative to the uploads root
}

// Files live on disk under UPLOADS_DIR, or in the R2 bucket when R2_* are
// set (production: Render's disk is wiped on every restart), with the same
// paths as keys. tmp/ is always on disk: multer writes there, and the
// content check reads it before the file goes to its place.
//   tmp/{uuid}                       multer writes here first
//   projects/{projectId}/{uuid}.ext  after the content check
//   products/{productId}/{uuid}.ext  product photos (see ProductImagesService)
//   .trash/{time}-{uuid}/{path}      removed files, kept TRASH_KEEP_DAYS for undo/Koshi
// The database keeps the relative path; links to a file are signed
// (UrlSigner: HMAC of id + expiry), so <img src> works without the login token.
@Injectable()
export class ProjectFilesStorage {
  readonly root: string;
  readonly tmpDir: string;
  private readonly r2: R2Store | null;

  constructor(
    config: ConfigService,
    private readonly signer: UrlSigner,
  ) {
    this.root = resolve(config.get<string>('UPLOADS_DIR') || './uploads');
    this.tmpDir = join(this.root, 'tmp');
    mkdirSync(this.tmpDir, { recursive: true });
    this.r2 = R2Store.fromConfig(config);
  }

  /**
   * Checks an upload multer saved in tmp/ and moves it into the project's
   * folder. Throws 400 (and deletes the upload) when the type isn't allowed.
   */
  async store(
    projectId: number,
    file: Express.Multer.File,
    imagesOnly: boolean,
  ): Promise<StoredFile> {
    return this.checkAndMove(
      projectDir(projectId),
      file,
      (head) => {
        const detected = detect(head, file.mimetype, file.originalname);
        return detected && (!imagesOnly || detected.image) ? detected : null;
      },
      imagesOnly ? IMAGE_MESSAGE : TYPE_MESSAGE,
    );
  }

  /** Like store(), for a voice message (audio only). */
  storeVoice(projectId: number, file: Express.Multer.File) {
    return this.checkAndMove(
      projectDir(projectId),
      file,
      detectAudio,
      AUDIO_MESSAGE,
    );
  }

  /**
   * Like store(), for one image (JPG, PNG, WEBP, HEIC/HEIF by content) kept
   * in `dir` (relative to the uploads root, e.g. "products/12").
   */
  storeImageIn(
    dir: string,
    file: Express.Multer.File,
    message = IMAGE_MESSAGE,
  ) {
    return this.checkAndMove(
      dir,
      file,
      (head) => {
        const detected = detect(head, file.mimetype, file.originalname);
        return detected?.image ? detected : null;
      },
      message,
    );
  }

  /**
   * Like store(), into any folder under the uploads root (e.g. "field/12"):
   * 'image' (JPG, PNG, WEBP, HEIC), 'audio' (as storeVoice), or 'document'
   * (images, PDF, Word, Excel and AutoCAD DWG), all by content.
   */
  storeIn(
    dir: string,
    file: Express.Multer.File,
    kind: 'image' | 'audio' | 'document',
  ) {
    if (kind === 'audio')
      return this.checkAndMove(dir, file, detectAudio, AUDIO_MESSAGE);
    return this.checkAndMove(
      dir,
      file,
      (head) => {
        const detected = detect(head, file.mimetype, file.originalname);
        if (kind === 'image') return detected?.image ? detected : null;
        return detected ?? detectDwg(head);
      },
      kind === 'image' ? IMAGE_MESSAGE : DOCUMENT_MESSAGE,
    );
  }

  private async checkAndMove(
    dir: string,
    file: Express.Multer.File,
    check: (head: Buffer) => Detected | null,
    message: string,
  ): Promise<StoredFile> {
    const tmpPath = this.inside(file.path);
    const head = Buffer.alloc(16);
    const handle = await open(tmpPath, 'r');
    try {
      await handle.read(head, 0, 16, 0);
    } finally {
      await handle.close();
    }
    const detected = check(head);
    if (!detected) {
      await this.discard(tmpPath);
      throw new BadRequestException(message);
    }
    const { size } = await stat(tmpPath);
    const storagePath = join(dir, `${randomUUID()}.${detected.ext}`)
      .split(sep)
      .join('/');
    if (this.r2) {
      await this.r2.putFile(
        this.key(storagePath),
        tmpPath,
        detected.mimeType,
        size,
      );
      await this.discard(tmpPath);
    } else {
      await mkdir(this.absolute(dir), { recursive: true });
      await rename(tmpPath, join(this.root, storagePath));
    }
    return {
      name: displayName(file.originalname),
      mimeType: detected.mimeType,
      size,
      storagePath,
    };
  }

  /**
   * Removes a stored file: it goes to the trash (kept TRASH_KEEP_DAYS) so an
   * undo or a restore from the Koshi can put it back. A file that is
   * already gone is fine.
   */
  async remove(storagePath: string) {
    await this.toTrash(storagePath);
  }

  async removeProjectDir(projectId: number) {
    await this.removeDir(projectDir(projectId));
  }

  /** Removes a folder under the uploads root (e.g. "products/12"), to the trash. */
  async removeDir(dir: string) {
    await this.toTrash(dir);
  }

  // ---------- Trash (for undo and the Koshi) ----------

  /** Moves a file or folder into a new trash folder, keeping its path. */
  async toTrash(path: string) {
    if (this.r2) return this.toTrashR2(this.r2, path);
    const from = this.absolute(path);
    try {
      await stat(from);
    } catch {
      return; // already gone
    }
    const to = join(
      this.root,
      TRASH_DIR,
      `${Date.now()}-${randomUUID()}`,
      path,
    );
    this.inside(to);
    await mkdir(join(to, '..'), { recursive: true });
    await rename(from, to);
  }

  /**
   * Puts a removed file back from the newest trash folder that has it.
   * Returns false when it is not in the trash (and not in place either).
   */
  async restoreFromTrash(storagePath: string): Promise<boolean> {
    if (this.r2) return this.restoreFromTrashR2(this.r2, storagePath);
    const target = this.absolute(storagePath);
    if (await this.exists(target)) return true;
    const trash = join(this.root, TRASH_DIR);
    const folders = (await readdir(trash).catch(() => [] as string[]))
      .sort()
      .reverse();
    for (const folder of folders) {
      const from = this.inside(join(trash, folder, storagePath));
      if (await this.exists(from)) {
        await mkdir(join(target, '..'), { recursive: true });
        await rename(from, target);
        return true;
      }
    }
    return false;
  }

  /** Deletes trash folders older than TRASH_KEEP_DAYS for good. */
  async emptyOldTrash() {
    const limit = Date.now() - TRASH_KEEP_DAYS * 24 * 60 * 60 * 1000;
    if (this.r2) {
      const old = (await this.r2.list(`${TRASH_DIR}/`)).filter(
        (o) => trashTime(o.key) < limit,
      );
      await this.r2.delete(old.map((o) => o.key));
      return;
    }
    const trash = join(this.root, TRASH_DIR);
    for (const folder of await readdir(trash).catch(() => [] as string[])) {
      const time = Number(folder.split('-')[0]);
      if (Number.isFinite(time) && time < limit) {
        await rm(join(trash, folder), { recursive: true, force: true });
      }
    }
  }

  // The same trash as on disk, as key prefixes: .trash/{time}-{uuid}/{path}.

  private async toTrashR2(r2: R2Store, path: string) {
    const key = this.key(path);
    const objects = (await r2.list(key)).filter(
      (o) => o.key === key || o.key.startsWith(`${key}/`),
    );
    if (objects.length === 0) return; // already gone
    const folder = `${TRASH_DIR}/${Date.now()}-${randomUUID()}`;
    for (const o of objects) await r2.move(o.key, `${folder}/${o.key}`);
  }

  private async restoreFromTrashR2(r2: R2Store, storagePath: string) {
    const key = this.key(storagePath);
    if (await r2.exists(key)) return true;
    // Newest trash folder first, as on disk.
    const match = (await r2.list(`${TRASH_DIR}/`))
      .map((o) => o.key)
      .filter((k) => k.split('/').slice(2).join('/') === key)
      .sort()
      .reverse()[0];
    if (!match) return false;
    await r2.move(match, key);
    return true;
  }

  private async exists(path: string) {
    try {
      await stat(path);
      return true;
    } catch {
      return false;
    }
  }

  /** Deletes multer's temporary files (after an error, or files not used). */
  async discardUploads(files: Express.Multer.File[]) {
    await Promise.all(
      files.map((f) => (f.path ? this.discard(f.path) : undefined)),
    );
  }

  async open(storagePath: string) {
    if (this.r2) {
      const object = await this.r2.get(this.key(storagePath));
      if (!object) throw new NotFoundException('Skedari nuk u gjet');
      return object;
    }
    const path = this.absolute(storagePath);
    try {
      const { size } = await stat(path);
      return { stream: createReadStream(path), size };
    } catch {
      throw new NotFoundException('Skedari nuk u gjet');
    }
  }

  // ---------- Signed links ----------

  /** "/projects/files/12/content?exp=…&sig=…" (+ "&download=1"). */
  signedUrls(fileId: number) {
    // Rounded to the hour, so the same file keeps the same URL for a while
    // and the browser can cache it.
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    const url = `/projects/files/${fileId}/content?${this.signer.query(URL_PURPOSE, fileId, exp)}`;
    return { url, downloadUrl: `${url}&download=1` };
  }

  verify(fileId: number, exp: string | undefined, sig: string | undefined) {
    return this.signer.verify(URL_PURPOSE, fileId, exp, sig);
  }

  // ---------- Paths ----------

  private absolute(storagePath: string) {
    return this.inside(join(this.root, storagePath));
  }

  // A bucket key: the stored path, never reaching outside it (no "..",
  // no leading "/") — the same rule as inside() for the disk.
  private key(storagePath: string) {
    const key = posix.normalize(storagePath.split(sep).join('/'));
    if (!key || key === '.' || key.startsWith('/') || key.startsWith('..')) {
      throw new BadRequestException('Shtegu i skedarit nuk është i vlefshëm');
    }
    return key;
  }

  // Never touch anything outside the uploads folder.
  private inside(path: string) {
    const full = resolve(path);
    const rel = relative(this.root, full);
    if (!rel || rel.startsWith('..') || resolve(this.root, rel) !== full) {
      throw new BadRequestException('Shtegu i skedarit nuk është i vlefshëm');
    }
    return full;
  }

  private async discard(path: string) {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}

/** The time a trash key was trashed: ".trash/{time}-{uuid}/…" → time. */
const trashTime = (key: string) => Number(key.split('/')[1]?.split('-')[0]);
