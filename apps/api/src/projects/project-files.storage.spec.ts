import { ConfigService } from '@nestjs/config';
import { mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Readable } from 'stream';
import { R2Object, R2Store } from '../uploads/r2-store';
import { UrlSigner } from '../uploads/url-signer';
import { ProjectFilesStorage, TRASH_KEEP_DAYS } from './project-files.storage';

// The bucket, in memory: enough of R2Store for the storage's R2 paths.
class FakeR2 {
  objects = new Map<string, { body: Buffer; type: string; time: number }>();

  putFile(key: string, path: string, type: string) {
    this.objects.set(key, { body: readFileSync(path), type, time: Date.now() });
    return Promise.resolve();
  }
  get(key: string) {
    const o = this.objects.get(key);
    return Promise.resolve(
      o ? { stream: Readable.from(o.body), size: o.body.length } : null,
    );
  }
  exists(key: string) {
    return Promise.resolve(this.objects.has(key));
  }
  list(prefix: string): Promise<R2Object[]> {
    return Promise.resolve(
      [...this.objects]
        .filter(([k]) => k.startsWith(prefix))
        .map(([key, o]) => ({ key, lastModified: o.time })),
    );
  }
  move(from: string, to: string) {
    const o = this.objects.get(from);
    if (o) this.objects.set(to, o);
    this.objects.delete(from);
    return Promise.resolve();
  }
  delete(keys: string[]) {
    keys.forEach((k) => this.objects.delete(k));
    return Promise.resolve();
  }
}

const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
]);

describe('ProjectFilesStorage on R2', () => {
  let r2: FakeR2;
  let storage: ProjectFilesStorage;
  let uploads: string;

  /** A file as multer leaves it in tmp/. */
  const upload = (name: string, body: Buffer) => {
    const path = join(uploads, 'tmp', name);
    writeFileSync(path, body);
    return {
      path,
      originalname: name,
      mimetype: 'image/png',
    } as Express.Multer.File;
  };

  const read = async (storagePath: string) => {
    const { stream } = await storage.open(storagePath);
    const chunks: Buffer[] = [];
    for await (const c of stream) chunks.push(c as Buffer);
    return Buffer.concat(chunks);
  };

  beforeEach(() => {
    uploads = mkdtempSync(join(tmpdir(), 'uploads-'));
    r2 = new FakeR2();
    jest.spyOn(R2Store, 'fromConfig').mockReturnValue(r2 as unknown as R2Store);
    const config = {
      get: (key: string) => (key === 'UPLOADS_DIR' ? uploads : undefined),
    } as unknown as ConfigService;
    storage = new ProjectFilesStorage(config, {} as UrlSigner);
  });

  afterEach(() => jest.restoreAllMocks());

  it('stores an upload in the bucket and empties tmp/', async () => {
    const file = upload('foto.png', PNG);
    const stored = await storage.store(7, file, true);

    expect(stored.storagePath).toMatch(/^projects\/7\/[0-9a-f-]+\.png$/);
    expect(stored.mimeType).toBe('image/png');
    expect(r2.objects.get(stored.storagePath)?.type).toBe('image/png');
    expect(() => readFileSync(file.path)).toThrow();
    expect(await read(stored.storagePath)).toEqual(PNG);
  });

  it('refuses a disallowed type and keeps nothing', async () => {
    const file = upload('x.png', Buffer.from('not really an image..'));
    await expect(storage.store(7, file, true)).rejects.toThrow();
    expect(r2.objects.size).toBe(0);
    expect(() => readFileSync(file.path)).toThrow();
  });

  it('remove → restore puts the file back (undo, Koshi)', async () => {
    const { storagePath } = await storage.store(7, upload('a.png', PNG), true);

    await storage.remove(storagePath);
    await expect(storage.open(storagePath)).rejects.toThrow('nuk u gjet');
    expect(await storage.restoreFromTrash(storagePath)).toBe(true);
    expect(await read(storagePath)).toEqual(PNG);
    expect([...r2.objects.keys()].some((k) => k.startsWith('.trash/'))).toBe(
      false,
    );
  });

  it('removes a whole folder, and restores each file from it', async () => {
    const a = await storage.store(7, upload('a.png', PNG), true);
    const b = await storage.store(7, upload('b.png', PNG), true);
    const other = await storage.store(70, upload('c.png', PNG), true);

    await storage.removeProjectDir(7);
    expect(await r2.exists(a.storagePath)).toBe(false);
    expect(await r2.exists(b.storagePath)).toBe(false);
    // "projects/7" must not take "projects/70" with it.
    expect(await r2.exists(other.storagePath)).toBe(true);

    expect(await storage.restoreFromTrash(b.storagePath)).toBe(true);
    expect(await r2.exists(b.storagePath)).toBe(true);
  });

  it('restoreFromTrash is false for a file never stored', async () => {
    expect(await storage.restoreFromTrash('projects/7/none.png')).toBe(false);
  });

  it('emptyOldTrash deletes only folders past TRASH_KEEP_DAYS', async () => {
    const old = Date.now() - (TRASH_KEEP_DAYS + 1) * 24 * 60 * 60 * 1000;
    r2.objects.set(`.trash/${old}-x/projects/7/old.png`, {
      body: PNG,
      type: 'image/png',
      time: old,
    });
    const { storagePath } = await storage.store(7, upload('n.png', PNG), true);
    await storage.remove(storagePath);

    await storage.emptyOldTrash();
    const keys = [...r2.objects.keys()];
    expect(keys.some((k) => k.endsWith('old.png'))).toBe(false);
    expect(keys.some((k) => k.endsWith(storagePath))).toBe(true);
  });

  it('never accepts a path outside the bucket prefix', async () => {
    await expect(storage.open('../secret')).rejects.toThrow();
    await expect(storage.open('/etc/passwd')).rejects.toThrow();
  });
});
