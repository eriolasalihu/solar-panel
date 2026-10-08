import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFiles,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { StockRole } from '@prisma/client';
import { Response } from 'express';
import { CurrentUserId } from '../auth/current-user.decorator';
import { parseWholeNumber } from '../common/query';
import { CleanupUploadsInterceptor } from '../projects/cleanup-uploads.interceptor';
import { MAX_REPORT_PHOTOS } from '../projects/project-files.storage';
import { UploadErrorsFilter } from '../projects/upload-errors.filter';
import { CurrentStockRole, StockRoles } from '../stock/stock-roles.decorator';
import { CalculationsService } from './calculations.service';
import { CreateAgendaItemDto } from './dto/agenda.dto';
import { CreateCalculationDto } from './dto/calculation.dto';
import { CreateMaterialRequestDto } from './dto/material-request.dto';
import { CreateFieldReportDto } from './dto/report.dto';
import { UpdateCalcSettingsDto } from './dto/settings.dto';
import { UpdateEngineerTaskDto } from './dto/task.dto';
import { EngineerStockService } from './engineer-stock.service';
import { EngineerService } from './engineer.service';

type UploadedReportFiles = Record<string, Express.Multer.File[] | undefined>;

// The engineer's workspace ("Inxhinieri"): /engineer/today, projects as 7
// phases, field reports, the agenda, the stock screen, the calculator's
// catalog/settings and saved calculations (offer PDF, reservation).
@Controller('engineer')
export class EngineerController {
  constructor(
    private readonly engineer: EngineerService,
    private readonly stock: EngineerStockService,
    private readonly calculations: CalculationsService,
  ) {}

  // ---------- Today and projects ----------

  @Get('today')
  today(@CurrentUserId() userId: number) {
    return this.engineer.today(userId);
  }

  @Get('projects')
  findProjects() {
    return this.engineer.findProjects();
  }

  @Get('projects/:id')
  findProject(@Param('id', ParseIntPipe) id: number) {
    return this.engineer.findProject(id);
  }

  @Patch('projects/:id/tasks/:taskId')
  updateTask(
    @Param('id', ParseIntPipe) id: number,
    @Param('taskId', ParseIntPipe) taskId: number,
    @Body() dto: UpdateEngineerTaskDto,
    @CurrentUserId() userId: number,
  ) {
    return this.engineer.updateTask(id, taskId, dto, userId);
  }

  // Every task of the current phase done (409 otherwise); DESIGN moves on
  // only by saving a calculation (400).
  @Post('projects/:id/advance')
  @HttpCode(200)
  advance(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.engineer.advance(id, userId);
  }

  // multipart/form-data: note, photos (0..10 images; "photos" or
  // "photos[]"), voice (0..1 audio), voiceSeconds.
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

  @Post('agenda')
  addAgendaItem(
    @Body() dto: CreateAgendaItemDto,
    @CurrentUserId() userId: number,
  ) {
    return this.engineer.addAgendaItem(dto, userId);
  }

  // ---------- Stock ----------

  @Get('stock')
  stockOverview(@CurrentUserId() userId: number) {
    return this.stock.stockOverview(userId);
  }

  @Post('stock/requests')
  @StockRoles('REQUESTER')
  requestMaterial(
    @Body() dto: CreateMaterialRequestDto,
    @CurrentUserId() userId: number,
  ) {
    return this.stock.requestMaterial(dto, userId);
  }

  // The requester of an APPROVED request confirms the pickup (an OUT
  // movement, like POST /stock/requests/:id/issue).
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

  // ---------- Calculator ----------

  @Get('catalog')
  catalog() {
    return this.stock.catalogWithImages();
  }

  @Get('settings')
  settings() {
    return this.stock.settings();
  }

  @Put('settings')
  saveSettings(
    @Body() dto: UpdateCalcSettingsDto,
    @CurrentUserId() userId: number,
  ) {
    return this.stock.saveSettings(dto, userId);
  }

  @Post('calculations')
  createCalculation(
    @Body() dto: CreateCalculationDto,
    @CurrentUserId() userId: number,
  ) {
    return this.calculations.create(dto, userId);
  }

  // /engineer/calculations?projectId=3
  @Get('calculations')
  findCalculations(@Query('projectId') projectId?: string) {
    return this.calculations.findAll(parseWholeNumber('projectId', projectId));
  }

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

  @Post('calculations/:id/reserve')
  @StockRoles('REQUESTER')
  reserve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.calculations.reserve(id, userId);
  }
}
