import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';

export const MAX_PRODUCT_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const IMAGE_MESSAGE = 'Fotoja duhet të jetë imazh (JPG, PNG, WEBP ose HEIC)';
const URL_PURPOSE = 'product-image';
// Catalogue photos change rarely: links are valid a week and stay the same
// all day, so lists can be cached; the "v" parameter changes with the photo.
const URL_TTL_SECONDS = 7 * 24 * 60 * 60;
const URL_ROUND_SECONDS = 24 * 60 * 60;

/** The columns a product's photo link needs (add them to a product select). */
export const productImageSelect = {
  imagePath: true,
  imageUpdatedAt: true,
  imageCredit: true,
} satisfies Prisma.ProductSelect;

/** A product as movements, requests and shipment lines show it. */
export const productRefSelect = {
  id: true,
  name: true,
  sku: true,
  unit: true,
  ...productImageSelect,
} satisfies Prisma.ProductSelect;

interface ImageColumns {
  id: number;
  imagePath: string | null;
  imageUpdatedAt: Date | null;
  imageCredit: string | null;
  imageMime?: string | null;
}

/** What the API sends instead of the stored columns. */
export interface ProductImageFields {
  /** Relative signed link, e.g. "/stock/products/3/image/content?exp=…&sig=…&v=…"; null = no photo. */
  imageUrl: string | null;
  /** "Foto: {author} · {license} · {source}" for licensed photos; else null. */
  imageCredit: string | null;
}

export type WithImage<T extends ImageColumns> = Omit<
  T,
  'imagePath' | 'imageMime' | 'imageUpdatedAt' | 'imageCredit'
> &
  ProductImageFields;

const productDir = (productId: number) => `products/${productId}`;

// One photo per product, stored under UPLOADS_DIR/products/{id}/{uuid}.ext
// through the same storage as the project files (content check, size limit,
// temp cleanup) and served by a signed link like them.
@Injectable()
export class ProductImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  // ---------- Links ----------

  url(p: ImageColumns): string | null {
    if (!p.imagePath) return null;
    const exp = this.signer.expiry(URL_TTL_SECONDS, URL_ROUND_SECONDS);
    const v = p.imageUpdatedAt
      ? Math.floor(p.imageUpdatedAt.getTime() / 1000)
      : 0;
    return `/stock/products/${p.id}/image/content?${this.signer.query(URL_PURPOSE, p.id, exp)}&v=${v}`;
  }

  fields(p: ImageColumns): ProductImageFields {
    return {
      imageUrl: this.url(p),
      imageCredit: p.imagePath ? p.imageCredit : null,
    };
  }

  /** The product with its photo columns replaced by imageUrl + imageCredit. */
  view<T extends ImageColumns>(p: T): WithImage<T> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { imagePath, imageMime, imageUpdatedAt, imageCredit, ...rest } = p;
    return { ...rest, ...this.fields(p) };
  }

  verify(productId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, productId, exp, sig);
  }

  // ---------- Files ----------

  /**
   * Stores the upload as the product's photo and deletes the previous one.
   * `credit` is for licensed photos (the demo); uploads from the app have none.
   */
  async replace(
    productId: number,
    file: Express.Multer.File,
    credit: string | null = null,
  ) {
    const before = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { imagePath: true },
    });
    if (!before) {
      await this.files.discardUploads([file]);
      throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    }
    const stored = await this.files.storeImageIn(
      productDir(productId),
      file,
      IMAGE_MESSAGE,
    );
    // Only if nobody changed the photo meanwhile (no file left behind).
    const { count } = await this.prisma.product
      .updateMany({
        where: { id: productId, imagePath: before.imagePath },
        data: {
          imagePath: stored.storagePath,
          imageMime: stored.mimeType,
          imageUpdatedAt: new Date(),
          imageCredit: credit,
        },
      })
      .catch(async (error: unknown) => {
        await this.files.remove(stored.storagePath);
        throw error;
      });
    if (count === 0) {
      await this.files.remove(stored.storagePath);
      throw new ConflictException(
        'Fotoja e produktit u ndryshua njëkohësisht. Provoni përsëri.',
      );
    }
    if (before.imagePath) await this.removeQuietly(before.imagePath);
  }

  /** Removes the product's photo; a product without one is fine. */
  async remove(productId: number) {
    const before = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { imagePath: true },
    });
    if (!before)
      throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    if (!before.imagePath) return;
    await this.prisma.product.updateMany({
      where: { id: productId, imagePath: before.imagePath },
      data: {
        imagePath: null,
        imageMime: null,
        imageUpdatedAt: null,
        imageCredit: null,
      },
    });
    await this.removeQuietly(before.imagePath);
  }

  /** After the product itself is deleted: its whole photo folder. */
  async removeFolder(productId: number) {
    await this.files.removeDir(productDir(productId));
  }

  async content(productId: number) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { imagePath: true, imageMime: true },
    });
    if (!product?.imagePath) {
      throw new NotFoundException('Produkti nuk ka foto');
    }
    const { stream, size } = await this.files.open(product.imagePath);
    return {
      stream,
      size,
      mimeType: product.imageMime ?? 'application/octet-stream',
    };
  }

  // The database is already right; a file that can't be deleted only wastes space.
  private async removeQuietly(storagePath: string) {
    await this.files.remove(storagePath).catch(() => undefined);
  }
}
