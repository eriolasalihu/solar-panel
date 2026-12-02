import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';

const URL_PURPOSE = 'product-document';
const URL_TTL_SECONDS = 12 * 60 * 60; // like the project files
/** Shown in the browser; anything else (Word, Excel) downloads. */
const SERVE_INLINE = /^(application\/pdf|image\/(jpeg|png|webp))$/;

/** "products/12/docs": a product's documents, beside its photo. */
const docsDir = (productId: number) => `products/${productId}/docs`;

const include = {
  uploadedBy: { select: { id: true, fullName: true } },
  movement: { select: { id: true, quantity: true, occurredAt: true } },
} as const;

// The papers kept on a product: the supplier's invoice ("fatura") that came
// with a stock entry, or any other document. PDF, images, Word or Excel,
// checked by content; served through a signed link.
@Injectable()
export class ProductDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  /** The product's documents, newest first, each with its signed link. */
  async list(productId: number) {
    const docs = await this.prisma.productDocument.findMany({
      where: { productId },
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return docs.map((d) => this.view(d));
  }

  /**
   * Keeps one file on the product; `movementId` ties it to the stock entry
   * it came with (it must be that product's).
   */
  async upload(
    productId: number,
    file: Express.Multer.File,
    movementId: number | undefined,
    userId: number,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      await this.files.discardUploads([file]);
      throw new NotFoundException(`Produkti ${productId} nuk u gjet`);
    }
    if (movementId !== undefined) {
      const movement = await this.prisma.stockMovement.findUnique({
        where: { id: movementId },
        select: { productId: true },
      });
      if (movement?.productId !== productId) {
        await this.files.discardUploads([file]);
        throw new BadRequestException(
          'Hyrja në stok nuk i përket këtij produkti',
        );
      }
    }
    const stored = await this.files.storeIn(
      docsDir(productId),
      file,
      'document',
    );
    try {
      const doc = await this.prisma.productDocument.create({
        data: {
          productId,
          movementId: movementId ?? null,
          name: stored.name,
          mimeType: stored.mimeType,
          size: stored.size,
          storagePath: stored.storagePath,
          uploadedById: userId,
        },
        include,
      });
      return this.view(doc);
    } catch (error) {
      await this.files.remove(stored.storagePath).catch(() => undefined);
      throw error;
    }
  }

  /** Deletes one document; its file goes to the trash (undo brings it back). */
  async remove(docId: number) {
    const doc = await this.prisma.productDocument.findUnique({
      where: { id: docId },
    });
    if (!doc) throw new NotFoundException('Dokumenti nuk u gjet');
    await this.prisma.productDocument.delete({ where: { id: docId } });
    await this.files.remove(doc.storagePath);
    return { id: docId };
  }

  verify(docId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, docId, exp, sig);
  }

  /** The file; PDF and images open in the browser unless `download`. */
  async content(docId: number, download: boolean) {
    const doc = await this.prisma.productDocument.findUnique({
      where: { id: docId },
      select: { storagePath: true, mimeType: true, name: true },
    });
    if (!doc) throw new NotFoundException('Dokumenti nuk u gjet');
    const { stream, size } = await this.files.open(doc.storagePath);
    const inline = !download && SERVE_INLINE.test(doc.mimeType);
    // ASCII fallback plus the real (UTF-8) name, per RFC 6266.
    const ascii = doc.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
    return {
      stream,
      size,
      mimeType: doc.mimeType,
      disposition: `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
    };
  }

  /** A signed link to one document (Ofertat shows a product's datasheet). */
  signedUrl(docId: number) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    return `/stock/documents/${docId}/content?${this.signer.query(URL_PURPOSE, docId, exp)}`;
  }

  private view(d: {
    id: number;
    productId: number;
    name: string;
    mimeType: string;
    size: number;
    createdAt: Date;
    uploadedBy: { id: number; fullName: string } | null;
    movement: { id: number; quantity: number; occurredAt: Date } | null;
  }) {
    const url = this.signedUrl(d.id);
    return {
      id: d.id,
      productId: d.productId,
      name: d.name,
      mimeType: d.mimeType,
      size: d.size,
      createdAt: d.createdAt,
      uploadedBy: d.uploadedBy,
      movement: d.movement && {
        id: d.movement.id,
        quantity: d.movement.quantity,
        occurredAt: d.movement.occurredAt.toISOString().slice(0, 10),
      },
      url,
      downloadUrl: `${url}&download=1`,
    };
  }
}
