import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { parseWholeNumber } from '../../common/query';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { ProductDocumentErrorsFilter } from '../../middlewares/upload/product-document-errors.filter';
import { ProductDocumentsService } from './product-documents.service';

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024; // 20 MB, like project documents

@ApiTags('stock')
@Controller('stock')
export class ProductDocumentsController {
  constructor(private readonly docs: ProductDocumentsService) {}

  /** List a product's documents (the invoices of what came in, and others) */
  @Get('products/:id/documents')
  @StockRoles('VIEWER')
  list(@Param('id', ParseIntPipe) id: number) {
    return this.docs.list(id);
  }

  /**
   * Keep a document on a product
   *
   * multipart/form-data: field "file" (PDF, JPG, PNG, WEBP, HEIC, Word or
   * Excel, checked by content, up to 20 MB) and optional "movementId", the
   * stock entry it came with.
   */
  @Post('products/:id/documents')
  @StockRoles('MANAGER')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1, fields: 5 },
    }),
    CleanupUploadsInterceptor,
  )
  upload(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('movementId') movementId: string | undefined,
    @CurrentUserId() userId: number,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    return this.docs.upload(
      id,
      file,
      parseWholeNumber('movementId', movementId),
      userId,
    );
  }

  /** Delete a product document (it can be brought back with undo) */
  @Delete('documents/:docId')
  @StockRoles('MANAGER')
  remove(@Param('docId', ParseIntPipe) docId: number) {
    return this.docs.remove(docId);
  }

  /** The document itself (public, signed link from the list) */
  @Public()
  @Get('documents/:docId/content')
  async content(
    @Param('docId', ParseIntPipe) docId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('download') download: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.docs.verify(docId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e dokumentit është e pavlefshme ose ka skaduar',
      );
    }
    const doc = await this.docs.content(docId, download === '1');
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(doc.stream, {
      type: doc.mimeType,
      disposition: doc.disposition,
      length: doc.size,
    });
  }
}
