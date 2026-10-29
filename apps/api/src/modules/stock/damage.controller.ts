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
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFiles,
  UseFilters,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { DamageStatus, StockRole } from '@prisma/client';
import { Response } from 'express';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { parseEnum, parseWholeNumber } from '../../common/query';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { DamagePhotoErrorsFilter } from '../../middlewares/upload/damage-photo-errors.filter';
import {
  DamageService,
  MAX_DAMAGE_PHOTO_BYTES,
  MAX_DAMAGE_PHOTOS,
} from './damage.service';
import {
  CreateDamageReportDto,
  DecideDamageReportDto,
} from './dto/damage-report.dto';
import {
  CurrentStockRole,
  StockRoles,
} from '../../middlewares/auth/stock-roles.decorator';

// Multipart text arrives as strings: this pipe turns the numbers into numbers
// (the global pipe only validates).
const formPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

// Damaged goods ("Malli i dëmtuar"): /stock/damage.
@ApiTags('Stock: damaged goods')
@Controller('stock/damage')
export class DamageController {
  constructor(private readonly damage: DamageService) {}

  /**
   * List damage reports
   *
   * /stock/damage?status=REPORTED&productId=3&projectId=7
   */
  @Get()
  @StockRoles('VIEWER')
  findAll(
    @Query('status') status?: string,
    @Query('productId') productId?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.damage.findAll({
      status: parseEnum('status', status, DamageStatus),
      productId: parseWholeNumber('productId', productId),
      projectId: parseWholeNumber('projectId', projectId),
    });
  }

  /**
   * Download a damage photo
   *
   * The photo itself. Public, because <img src> can't send the login token;
   * the link (photos[].url in every report) carries a signature.
   */
  @Public()
  @Get('photos/:photoId/content')
  async photoContent(
    @Param('photoId', ParseIntPipe) photoId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.damage.verifyPhoto(photoId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e fotos është e pavlefshme ose ka skaduar',
      );
    }
    const photo = await this.damage.photoContent(photoId);
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(photo.stream, {
      type: photo.mimeType,
      disposition: 'inline',
      length: photo.size,
    });
  }

  /** Get a damage report */
  @Get(':id')
  @StockRoles('VIEWER')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.damage.findOne(id);
  }

  /**
   * Report damaged goods
   *
   * multipart/form-data: productId, quantity, location, description,
   * projectId?, shipmentId?, photos (0..6 images, "photos" or "photos[]";
   * JPG, PNG, WEBP or HEIC by content, up to 10 MB each).
   */
  @Post()
  @StockRoles('REQUESTER')
  @UseFilters(DamagePhotoErrorsFilter)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photos', maxCount: MAX_DAMAGE_PHOTOS },
        { name: 'photos[]', maxCount: MAX_DAMAGE_PHOTOS },
      ],
      {
        limits: {
          fileSize: MAX_DAMAGE_PHOTO_BYTES,
          files: MAX_DAMAGE_PHOTOS,
          fields: 10,
          fieldSize: 64 * 1024,
        },
      },
    ),
    CleanupUploadsInterceptor,
  )
  create(
    @Body(formPipe) dto: CreateDamageReportDto,
    @UploadedFiles()
    files: Record<string, Express.Multer.File[] | undefined> | undefined,
    @CurrentUserId() userId: number,
  ) {
    const photos = [...(files?.photos ?? []), ...(files?.['photos[]'] ?? [])];
    if (photos.length > MAX_DAMAGE_PHOTOS) {
      throw new BadRequestException(
        `Mund të ngarkoni deri në ${MAX_DAMAGE_PHOTOS} foto`,
      );
    }
    return this.damage.create(dto, photos, userId);
  }

  /**
   * Decide what happens to damaged goods
   *
   * REPAIRED, RETURNED or WRITTEN_OFF (a note is required for the last two).
   */
  @Post(':id/decide')
  @StockRoles('MANAGER')
  @HttpCode(200)
  decide(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DecideDamageReportDto,
    @CurrentUserId() userId: number,
  ) {
    return this.damage.decide(id, dto, userId);
  }

  /**
   * Delete a damage report
   *
   * The reporter while it waits for a decision, or a stock ADMIN.
   */
  @Delete(':id')
  @StockRoles('REQUESTER')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
    @CurrentStockRole() role: StockRole,
  ) {
    return this.damage.remove(id, userId, role);
  }
}
