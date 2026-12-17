import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Put,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { StockMovementType } from '@prisma/client';
import { Response } from 'express';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { parseEnum, parseWholeNumber } from '../../common/query';
import {
  CreateAdjustmentDto,
  CreateInMovementDto,
} from './dto/stock-movement.dto';
import {
  SetProductSuppliersDto,
  UpdateStockProfileDto,
} from './dto/stock-product.dto';
import { StockImportDto } from './dto/stock-import.dto';
import { ProductImageErrorsFilter } from '../../middlewares/upload/product-image-errors.filter';
import { ProductImagesService } from './product-images.service';
import { StockImportService } from './stock-import.service';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import { StockWeekReportService } from './stock-week-report.service';
import { StockService } from './stock.service';
import { DAY, DAY_MESSAGE } from './stock.utils';

const parseDay = (name: string, value?: string) => {
  if (value === undefined || value === '') return undefined;
  if (!DAY.test(value) || Number.isNaN(Date.parse(value))) {
    throw new BadRequestException(`${name}: ${DAY_MESSAGE}`);
  }
  return value;
};

// The Stock module: everything starts with /stock. Each route names the
// lowest stock role that may call it (VIEWER < REQUESTER < MANAGER < ADMIN).
@ApiTags('Stock')
@Controller('stock')
export class StockController {
  constructor(
    private readonly stock: StockService,
    private readonly importer: StockImportService,
    private readonly images: ProductImagesService,
    private readonly weekReport: StockWeekReportService,
  ) {}

  /**
   * Download the stock week as PDF
   *
   * The stock manager's week as a PDF: /stock/weekly-report/pdf?date=2026-10-19
   */
  @Get('weekly-report/pdf')
  @StockRoles('VIEWER')
  async weeklyPdf(@Res() res: Response, @Query('date') date?: string) {
    const { buffer, filename } = await this.weekReport.pdf(date);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  /**
   * Get the stock overview
   *
   * Counts and alerts for the top of the stock page.
   */
  @Get('overview')
  @StockRoles('VIEWER')
  overview() {
    return this.stock.overview();
  }

  /**
   * List products with their stock
   *
   * ?archived=1: the archived products only (the products tab's
   * "Të arkivuarat"); otherwise the active ones.
   */
  @Get('products')
  @StockRoles('VIEWER')
  products(@Query('archived') archived?: string) {
    return archived === '1'
      ? this.stock.stockProducts({}, { archived: 'only' })
      : this.stock.stockProducts();
  }

  /**
   * Get a product's stock details
   *
   * One product with its latest 20 activity items.
   */
  @Get('products/:id')
  @StockRoles('VIEWER')
  product(@Param('id', ParseIntPipe) id: number) {
    return this.stock.productDetail(id);
  }

  /**
   * Reserved for projects
   *
   * «Të zëna për projekte» on a product: each approved request and each
   * Transporti request not loaded yet, with the project, when and who.
   */
  @Get('products/:id/reservations')
  @StockRoles('VIEWER')
  reservations(@Param('id', ParseIntPipe) id: number) {
    return this.stock.productReservations(id);
  }

  /**
   * Pieces per supplier
   *
   * «Furnitorët» on a product: how many pieces came from each supplier,
   * with each arrival; what has no supplier written comes last.
   */
  @Get('products/:id/supplier-receipts')
  @StockRoles('VIEWER')
  supplierReceipts(@Param('id', ParseIntPipe) id: number) {
    return this.stock.supplierReceipts(id);
  }

  /**
   * Update a product's stock settings
   *
   * Unit, minimum, warehouse, location, packaging, specs.
   */
  @Patch('products/:id/profile')
  @StockRoles('MANAGER')
  updateProfile(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStockProfileDto,
  ) {
    return this.stock.updateProfile(id, dto);
  }

  /**
   * Set a product's suppliers
   *
   * The whole list and the main one.
   */
  @Put('products/:id/suppliers')
  @StockRoles('MANAGER')
  setSuppliers(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetProductSuppliersDto,
  ) {
    return this.stock.setSuppliers(id, dto);
  }

  /**
   * Upload a product photo
   *
   * multipart/form-data, field "image": JPG, PNG, WEBP or HEIC/HEIF (checked
   * by content), up to 10 MB. Replaces the previous photo.
   */
  @Post('products/:id/image')
  @StockRoles('MANAGER')
  @HttpCode(200)
  @UseFilters(ProductImageErrorsFilter)
  @UseInterceptors(FileInterceptor('image'), CleanupUploadsInterceptor)
  uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Zgjidhni një foto (fusha «image»)');
    }
    return this.stock.setImage(id, file);
  }

  /** Delete a product photo */
  @Delete('products/:id/image')
  @StockRoles('MANAGER')
  removeImage(@Param('id', ParseIntPipe) id: number) {
    return this.stock.removeImage(id);
  }

  /**
   * Download a product photo
   *
   * The photo itself. Public, because <img src> can't send the login token;
   * the link (imageUrl in every product response) carries a signature.
   * A new photo gets a new link (&v=…), so browsers may keep it for long.
   */
  @Public()
  @Get('products/:id/image/content')
  async imageContent(
    @Param('id', ParseIntPipe) id: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.images.verify(id, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e fotos është e pavlefshme ose ka skaduar',
      );
    }
    const image = await this.images.content(id);
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=604800, immutable',
    });
    return new StreamableFile(image.stream, {
      type: image.mimeType,
      disposition: 'inline',
      length: image.size,
    });
  }

  /**
   * List recent stock activity
   *
   * /stock/activity?productId=3&limit=50
   */
  @Get('activity')
  @StockRoles('VIEWER')
  activity(
    @Query('productId') productId?: string,
    @Query('limit') limit?: string,
  ) {
    const n = parseWholeNumber('limit', limit) ?? 20;
    if (n < 1 || n > 200) {
      throw new BadRequestException('limit duhet të jetë nga 1 deri 200');
    }
    return this.stock.activity({
      productId: parseWholeNumber('productId', productId),
      limit: n,
    });
  }

  /**
   * List stock movements
   *
   * /stock/movements?productId=3&type=OUT&from=2026-10-01&to=2026-10-31
   */
  @Get('movements')
  @StockRoles('VIEWER')
  movements(
    @Query('productId') productId?: string,
    @Query('type') type?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.stock.movements({
      productId: parseWholeNumber('productId', productId),
      type: parseEnum('type', type, StockMovementType),
      from: parseDay('from', from),
      to: parseDay('to', to),
    });
  }

  /** "Stoku doganor": what was added as customs stock, per product */
  @Get('customs')
  @StockRoles('VIEWER')
  customs() {
    return this.stock.customs();
  }

  /** Record goods coming in */
  @Post('movements/in')
  @StockRoles('MANAGER')
  recordIn(@Body() dto: CreateInMovementDto, @CurrentUserId() userId: number) {
    return this.stock.recordIn(dto, userId);
  }

  /** Correct a product's stock count */
  @Post('movements/adjust')
  @StockRoles('MANAGER')
  adjust(@Body() dto: CreateAdjustmentDto, @CurrentUserId() userId: number) {
    return this.stock.adjust(dto, userId);
  }

  /**
   * Import products and stock levels
   *
   * 200: a dry run creates nothing; a real import reports what it did.
   */
  @Post('import')
  @StockRoles('MANAGER')
  @HttpCode(200)
  import(@Body() dto: StockImportDto, @CurrentUserId() userId: number) {
    return this.importer.import(dto, userId);
  }
}
