import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UnauthorizedException,
  UploadedFiles,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  FieldFileKind,
  FieldPhaseKey,
  FieldReportStatus,
} from '@prisma/client';
import { Request, Response } from 'express';
import { AuthedRequest } from '../../middlewares/auth/auth.guard';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { FieldWorkerAllowed } from '../../middlewares/auth/field-worker.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { parseEnum, parseWholeNumber } from '../../common/query';
import { DAY } from '../stock/stock.utils';
import {
  SavePlanDto,
  StartPlanDto,
  TickDto,
  UpdatePhaseDto,
} from './dto/plan.dto';
import { StaffReportFormDto } from './dto/report-form.dto';
import {
  ApproveReportDto,
  ReopenReportDto,
  ReturnReportDto,
} from './dto/review.dto';
import { FieldEventsService } from './field-events.service';
import { processView } from './field-process';
import { FieldReportsService } from './field-reports.service';
import { FieldStreamService } from './field-stream.service';
import { FieldWeatherService } from './field-weather.service';
import { ReportUploadsInterceptor, toUploads } from './field-uploads';
import { FieldService } from './field.service';

// Multipart text: numbers and booleans arrive as strings (see the DTO).
export const formPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

export const phasePipe = new ParseEnumPipe(FieldPhaseKey, {
  exceptionFactory: () =>
    new BadRequestException(
      `Faza duhet të jetë një nga: ${Object.values(FieldPhaseKey).join(', ')}`,
    ),
});

const day = (name: string, value?: string) => {
  if (value === undefined || value === '') return undefined;
  if (!DAY.test(value)) {
    throw new BadRequestException(
      `${name} duhet të jetë në formatin yyyy-MM-dd`,
    );
  }
  return value;
};

// Field execution ("Puna në terren") for staff: the overview for Edon &
// Vigan, the project field view, plans, phases, report review, live events.
// Field workers are refused here by the AuthGuard except where marked.
@ApiTags('Field')
@Controller('field')
export class FieldController {
  constructor(
    private readonly field: FieldService,
    private readonly reports: FieldReportsService,
    private readonly events: FieldEventsService,
    private readonly stream: FieldStreamService,
    private readonly weather: FieldWeatherService,
  ) {}

  /**
   * Get the field process template
   *
   * The template: 10 phases, sub-phases, checks, report fields, risks.
   * Static; the worker app renders its form from it too.
   */
  @FieldWorkerAllowed()
  @Get('process')
  process() {
    return processView();
  }

  /** Get the field work overview */
  @Get('overview')
  overview() {
    return this.field.overview();
  }

  /** Get a project's field plan and progress */
  @Get('projects/:projectId')
  project(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.field.detail(projectId);
  }

  /**
   * List one project's field reports
   *
   * One project's reports, a page at a time, with a search and per-state
   * counts (the project's "Raportet" tab, infinite scroll).
   */
  @Get('projects/:projectId/reports')
  projectReports(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Query('phase') phase?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const size = parseWholeNumber('limit', limit) ?? 20;
    return this.reports.findPage({
      projectId,
      phase: parseEnum('phase', phase, FieldPhaseKey),
      status: parseEnum('status', status, FieldReportStatus),
      q: q?.slice(0, 100),
      cursor: parseWholeNumber('cursor', cursor),
      limit: Math.min(Math.max(size, 1), 50),
    });
  }

  /**
   * Get the weather forecast for a site
   *
   * The site's next 3 days, with warnings for the phases now running.
   */
  @Get('projects/:projectId/weather')
  projectWeather(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.weather.forProject(projectId);
  }

  /** Save a project's field plan */
  @Post('projects/:projectId/plan')
  @HttpCode(200)
  savePlan(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: SavePlanDto,
    @CurrentUserId() userId: number,
  ) {
    return this.field.savePlan(projectId, dto, userId);
  }

  /**
   * Start the field plan of a late project
   *
   * A late project's first plan, after asking: { closeDone: true } marks
   * the field phases behind its stage done.
   */
  @Post('projects/:projectId/start')
  @HttpCode(200)
  startPlan(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: StartPlanDto,
    @CurrentUserId() userId: number,
  ) {
    return this.field.startPlan(projectId, dto.closeDone, userId);
  }

  /** Update a field phase */
  @Patch('projects/:projectId/phases/:phase')
  updatePhase(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('phase', phasePipe) phase: FieldPhaseKey,
    @Body() dto: UpdatePhaseDto,
    @CurrentUserId() userId: number,
  ) {
    return this.field.updatePhase(projectId, phase, dto, userId);
  }

  /** Tick a sub-phase */
  @Patch('projects/:projectId/subphases/:code')
  tickSubphase(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: TickDto,
    @CurrentUserId() userId: number,
  ) {
    return this.field.tickSubphase(projectId, code, dto, userId);
  }

  /** Tick a phase check */
  @Patch('projects/:projectId/checks/:phase/:index')
  tickCheck(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('phase', phasePipe) phase: FieldPhaseKey,
    @Param('index', ParseIntPipe) index: number,
    @Body() dto: TickDto,
    @CurrentUserId() userId: number,
  ) {
    return this.field.tickCheck(projectId, phase, index, dto, userId);
  }

  /**
   * List field reports
   *
   * /field/reports?projectId=3&phase=PILES&status=SUBMITTED&from=…&to=…
   */
  @Get('reports')
  findReports(
    @Query('projectId') projectId?: string,
    @Query('phase') phase?: string,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.findAll({
      projectId: parseWholeNumber('projectId', projectId),
      phase: parseEnum('phase', phase, FieldPhaseKey),
      status: parseEnum('status', status, FieldReportStatus),
      from: day('from', from),
      to: day('to', to),
    });
  }

  /** Get a field report */
  @Get('reports/:id')
  findReport(@Param('id', ParseIntPipe) id: number) {
    return this.reports.findOne(id);
  }

  /**
   * Submit a field report as staff
   *
   * Staff reporting (Rroni himself): same multipart as /field/my/reports;
   * approved at once unless autoApprove=false.
   */
  @Post('reports')
  @ReportUploadsInterceptor()
  submit(
    @Body(formPipe) dto: StaffReportFormDto,
    @UploadedFiles()
    files: Record<string, Express.Multer.File[] | undefined> | undefined,
    @Req() req: AuthedRequest,
  ) {
    const { autoApprove, ...form } = dto;
    return this.reports.submit(
      { id: req.user.sub, kind: req.userKind! },
      form,
      toUploads(files),
      autoApprove ?? true,
    );
  }

  /** Approve a field report */
  @Post('reports/:id/approve')
  @HttpCode(200)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveReportDto,
    @CurrentUserId() userId: number,
  ) {
    return this.reports.approve(id, dto, userId);
  }

  /** Return a field report for changes */
  @Post('reports/:id/return')
  @HttpCode(200)
  returnReport(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReturnReportDto,
    @CurrentUserId() userId: number,
  ) {
    return this.reports.returnReport(id, dto, userId);
  }

  /**
   * Reopen an approved field report
   *
   * Staff only (field workers are refused by the AuthGuard): an APPROVED
   * report back to RETURNED with the reason, so it can be fixed and resent.
   */
  @Post('reports/:id/reopen')
  @HttpCode(200)
  reopen(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenReportDto,
    @CurrentUserId() userId: number,
  ) {
    return this.reports.reopen(id, dto, userId);
  }

  /**
   * Get a token for the live updates stream
   *
   * A 60-second token for opening the stream (EventSource sends no header).
   */
  @FieldWorkerAllowed()
  @Post('events/token')
  @HttpCode(200)
  eventsToken(@CurrentUserId() userId: number) {
    return this.events.issueToken(userId);
  }

  /**
   * Stream live field updates
   *
   * GET /field/events?token=… (text/event-stream). Public: the token is
   * checked here, not by the AuthGuard.
   */
  @Public()
  @Get('events')
  async eventsStream(
    @Query('token') token: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const userId = this.events.verifyToken(token);
    if (userId === null) {
      throw new UnauthorizedException(
        'Lidhja për njoftimet e drejtpërdrejta është e pavlefshme ose ka skaduar',
      );
    }
    await this.stream.open(userId, req, res);
  }

  /**
   * Download a field report file
   *
   * A photo, file or voice message of a report. Public, because <img src>
   * and <audio src> can't send the login token; the link is signed.
   */
  @Public()
  @Get('files/:fileId/content')
  async fileContent(
    @Param('fileId', ParseIntPipe) fileId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('download') download: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.reports.verifyFile(fileId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e skedarit është e pavlefshme ose ka skaduar',
      );
    }
    const file = await this.reports.fileContent(fileId);
    const inline =
      download !== '1' &&
      (file.kind !== FieldFileKind.FILE ||
        file.mimeType === 'application/pdf' ||
        file.mimeType.startsWith('image/'));
    const name = file.name ?? `skedar-${fileId}`;
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
      'Content-Security-Policy':
        "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
    });
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      disposition: `${inline ? 'inline' : 'attachment'}; filename="${name.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      length: file.size,
    });
  }
}
