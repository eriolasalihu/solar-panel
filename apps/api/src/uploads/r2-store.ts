import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { createReadStream } from 'fs';
import { Readable } from 'stream';

/** One object in the bucket, as a listing returns it. */
export interface R2Object {
  key: string;
  lastModified: number;
}

// Cloudflare R2 (S3-compatible) for uploads in production. Render's free
// disk is wiped on every restart and redeploy; the bucket is not. The
// bucket stays private: files still reach the browser only through the
// API's signed links, exactly as with the disk.
export class R2Store {
  private readonly client: S3Client;

  private constructor(
    accountId: string,
    accessKeyId: string,
    secretAccessKey: string,
    private readonly bucket: string,
  ) {
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  /** The store when R2_* are all set (validateEnv checks they come together), else null: the disk. */
  static fromConfig(config: ConfigService): R2Store | null {
    const get = (key: string) => config.get<string>(key)?.trim() ?? '';
    const bucket = get('R2_BUCKET');
    if (!bucket) return null;
    return new R2Store(
      get('R2_ACCOUNT_ID'),
      get('R2_ACCESS_KEY_ID'),
      get('R2_SECRET_ACCESS_KEY'),
      bucket,
    );
  }

  async putFile(key: string, path: string, contentType: string, size: number) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: createReadStream(path),
        ContentLength: size,
        ContentType: contentType,
      }),
    );
  }

  /** The object's content, or null when there is no such key. */
  async get(key: string): Promise<{ stream: Readable; size: number } | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return { stream: res.Body as Readable, size: res.ContentLength ?? 0 };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch (error) {
      if (isNotFound(error)) return false;
      throw error;
    }
  }

  /** Every object whose key starts with `prefix` (all pages). */
  async list(prefix: string): Promise<R2Object[]> {
    const objects: R2Object[] = [];
    let token: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: token,
        }),
      );
      for (const o of page.Contents ?? []) {
        if (o.Key) {
          objects.push({
            key: o.Key,
            lastModified: o.LastModified?.getTime() ?? 0,
          });
        }
      }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return objects;
  }

  /** S3 has no rename: copy, then delete the original. */
  async move(from: string, to: string) {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        CopySource: `${this.bucket}/${encodeURIComponent(from).replace(/%2F/g, '/')}`,
        Key: to,
      }),
    );
    await this.delete([from]);
  }

  async delete(keys: string[]) {
    // DeleteObjects takes at most 1000 keys per call.
    for (let i = 0; i < keys.length; i += 1000) {
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: {
            Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })),
            Quiet: true,
          },
        }),
      );
    }
  }
}

const isNotFound = (error: unknown) => {
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e?.name === 'NoSuchKey' ||
    e?.name === 'NotFound' ||
    e?.$metadata?.httpStatusCode === 404
  );
};
