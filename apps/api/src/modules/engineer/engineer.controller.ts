import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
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
import { StockRole } from '@prisma/client';
import { Response } from 'express';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { parseWholeNumber } from '../../common/query';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { MAX_REPORT_PHOTOS } from '../../integrations/storage/project-files.storage';
import { UploadErrorsFilter } from '../../middlewares/upload/upload-errors.filter';
import {
  CurrentStockRole,
  StockRoles,
} from '../../middlewares/auth/stock-roles.decorator';
import { CalculationsService } from './calculations.service';
import { CreateAgendaItemDto } from './dto/agenda.dto';
import { CreateCalculationDto } from './dto/calculation.dto';
import { CreateMaterialRequestDto } from './dto/material-request.dto';
import { CreateEngineerNoteDto, UpdateEngineerNoteDto } from './dto/note.dto';
import { CreateFieldReportDto } from './dto/report.dto';
import { UpdateCalcSettingsDto } from './dto/settings.dto';
import { UpdateEngineerTaskDto } from './dto/task.dto';
import {
  EngineerNotesService,
  MAX_NOTE_PHOTOS,
} from './engineer-notes.service';
import { EngineerStockService } from './engineer-stock.service';
import { EngineerService } from './engineer.service';

type UploadedReportFiles = Record<string, Express.Multer.File[] | undefined>;

// A note's photos arrive as "photos" or "photos[]".
const notePhotosInterceptor = FileFieldsInterceptor([
  { name: 'photos', maxCount: MAX_NOTE_PHOTOS },
  { name: 'photos[]', maxCount: MAX_NOTE_PHOTOS },
]);
const notePhotos = (files: UploadedReportFiles | undefined) => [
  ...(files?.photos ?? []),
  ...(files?.['photos[]'] ?? []),
];

// Multipart text arrives as strings: this pipe turns "12" / "true" into a
// number / boolean (the global pipe only validates).
const formPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

// The engineer's workspace ("Inxhinieri"): /engineer/today, projects as 7
// phases, field reports, the agenda, the stock screen, the calculator's
// catalog/settings and saved calculations (offer PDF, reservation), and
// the notebook (/engineer/notes).
@ApiTags('Engineer')
@Controller('engineer')
export class EngineerController {
  constructor(
    private readonly engineer: EngineerService,
    private readonly stock: EngineerStockService,
    private readonly calculations: CalculationsService,
    private readonly notes: EngineerNotesService,
  ) {}

  /** Get the engineer's day */
  @Get('today')
  today(@CurrentUserId() userId: number) {
    return this.engineer.today(userId);
  }

  /** List the engineer's projects */
  @Get('projects')
  findProjects() {
    return this.engineer.findProjects();
  }

  /** Get a project's engineering workspace */
  @Get('projects/:id')
  findProject(@Param('id', ParseIntPipe) id: number) {
    return this.engineer.findProject(id);
  }

  /** Update a project task */
  @Patch('projects/:id/tasks/:taskId')
  updateTask(
    @Param('id', ParseIntPipe) id: number,
    @Param('taskId', ParseIntPipe) taskId: number,
    @Body() dto: UpdateEngineerTaskDto,
    @CurrentUserId() userId: number,
  ) {
    return this.engineer.updateTask(id, taskId, dto, userId);
  }

  /**
   * Move a project to the next engineering phase
   *
   * Every task of the current phase done (409 otherwise); DESIGN moves on
   * only by saving a calculation (400).
   */
  @Post('projects/:id/advance')
  @HttpCode(200)
  advance(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.engineer.advance(id, userId);
  }

  /**
   * Add a site report to a project
   *
   * multipart/form-data: note, photos (0..10 images; "photos" or
   * "photos[]"), voice (0..1 audio), voiceSeconds.
   */
  @Post('projects/:id/reports')
  @UseFilters(UploadErrorsFilter)
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'photos', maxCount: MAX_REPORT_PHOTOS },
      { name: 'photos[]', maxCount: MAX_REPORT_PHOTOS },
      { name: 'voice', maxCount: 1 },
    ]),
    CleanupUploadsInterceptor,
  )
  addReport(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFieldReportDto,
    @UploadedFiles() files: UploadedReportFiles | undefined,
    @CurrentUserId() userId: number,
  ) {
    const photos = [...(files?.photos ?? []), ...(files?.['photos[]'] ?? [])];
    return this.engineer.addReport(id, dto, photos, files?.voice?.[0], userId);
  }

  /** Add an item to the engineer's agenda */
  @Post('agenda')
  addAgendaItem(
    @Body() dto: CreateAgendaItemDto,
    @CurrentUserId() userId: number,
  ) {
    return this.engineer.addAgendaItem(dto, userId);
  }

  /**
   * List notes
   *
   * ?q= searches the title, the text and the project's name.
   */
  @Get('notes')
  findNotes(@CurrentUserId() userId: number, @Query('q') q?: string) {
    return this.notes.findAll(userId, q);
  }

  /**
   * Add a note
   *
   * JSON, or multipart/form-data with the fields and photos (0..10 images,
   * "photos" or "photos[]"; JPG, PNG, WEBP or HEIC by content). A note can
   * be only photos (taken with the camera straight as a note).
   */
  @Post('notes')
  @UseFilters(UploadErrorsFilter)
  @UseInterceptors(notePhotosInterceptor, CleanupUploadsInterceptor)
  createNote(
    @Body(formPipe) dto: CreateEngineerNoteDto,
    @UploadedFiles() files: UploadedReportFiles | undefined,
    @CurrentUserId() userId: number,
  ) {
    return this.notes.create(dto, notePhotos(files), userId);
  }

  /** Update a note */
  @Patch('notes/:id')
  updateNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEngineerNoteDto,
    @CurrentUserId() userId: number,
  ) {
    return this.notes.update(id, dto, userId);
  }

  /** Delete a note */
  @Delete('notes/:id')
  @HttpCode(204)
  removeNote(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.notes.remove(id, userId);
  }

  /**
   * Add photos to a note
   *
   * multipart/form-data: more photos for a note (10 at most in all).
   */
  @Post('notes/:id/photos')
  @UseFilters(UploadErrorsFilter)
  @UseInterceptors(notePhotosInterceptor, CleanupUploadsInterceptor)
  addNotePhotos(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: UploadedReportFiles | undefined,
    @CurrentUserId() userId: number,
  ) {
    return this.notes.addPhotos(id, notePhotos(files), userId);
  }

  /** Delete a note photo */
  @Delete('notes/:id/photos/:photoId')
  removeNotePhoto(
    @Param('id', ParseIntPipe) id: number,
    @Param('photoId', ParseIntPipe) photoId: number,
    @CurrentUserId() userId: number,
  ) {
    return this.notes.removePhoto(id, photoId, userId);
  }

  /**
   * Download a note photo
   *
   * The photo itself. Public, because <img src> can't send the login token;
   * the link (photos[].url in every note) carries a signature.
   */
  @Public()
  @Get('notes/photos/:photoId/content')
  async notePhotoContent(
    @Param('photoId', ParseIntPipe) photoId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.notes.verifyPhoto(photoId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e fotos është e pavlefshme ose ka skaduar',
      );
    }
    const photo = await this.notes.photoContent(photoId);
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

  /** Get the stock overview for the engineer */
  @Get('stock')
  stockOverview(@CurrentUserId() userId: number) {
    return this.stock.stockOverview(userId);
  }

  /** Request material from stock */
  @Post('stock/requests')
  @StockRoles('REQUESTER')
  requestMaterial(
    @Body() dto: CreateMaterialRequestDto,
    @CurrentUserId() userId: number,
  ) {
    return this.stock.requestMaterial(dto, userId);
  }

  /**
   * Confirm picking up requested material
   *
   * The requester of an APPROVED request confirms the pickup (an OUT
   * movement, like POST /stock/requests/:id/issue).
   */
  @Post('stock/requests/:id/pickup')
  @StockRoles('REQUESTER')
  @HttpCode(200)
  pickup(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
    @CurrentStockRole() role: StockRole,
  ) {
    return this.stock.pickup(id, userId, role);
  }

  /** Get the product catalog for calculations */
  @Get('catalog')
  catalog() {
    return this.stock.catalogWithImages();
  }

  /** Get the engineer's settings */
  @Get('settings')
  settings() {
    return this.stock.settings();
  }

  /** Save the engineer's settings */
  @Put('settings')
  saveSettings(
    @Body() dto: UpdateCalcSettingsDto,
    @CurrentUserId() userId: number,
  ) {
    return this.stock.saveSettings(dto, userId);
  }

  /** Save a solar calculation */
  @Post('calculations')
  createCalculation(
    @Body() dto: CreateCalculationDto,
    @CurrentUserId() userId: number,
  ) {
    return this.calculations.create(dto, userId);
  }

  /**
   * List solar calculations
   *
   * /engineer/calculations?projectId=3
   */
  @Get('calculations')
  findCalculations(@Query('projectId') projectId?: string) {
    return this.calculations.findAll(parseWholeNumber('projectId', projectId));
  }

  /** Download a calculation's offer as PDF */
  @Get('calculations/:id/offer.pdf')
  async offerPdf(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { buffer, filename } = await this.calculations.offerPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'private, no-store',
    });
    res.end(buffer);
  }

  /** Reserve a calculation's products in stock */
  @Post('calculations/:id/reserve')
  @StockRoles('REQUESTER')
  reserve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.calculations.reserve(id, userId);
  }
}
