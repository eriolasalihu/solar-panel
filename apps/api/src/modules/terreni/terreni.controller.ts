import {
  applyDecorators,
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UnauthorizedException,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { parseEnum, parseWholeNumber } from '../../common/query';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { FieldWorkerAllowed } from '../../middlewares/auth/field-worker.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { TerreniUploadErrorsFilter } from '../../middlewares/upload/terreni-upload-errors.filter';
import { CreateReporterDto, UpdateReporterDto } from './dto/reporter.dto';
import {
  CheckDto,
  DecideCheckDto,
  InstantiateBlueprintDto,
  MembersDto,
  MountTypeDto,
  OpenProblemDto,
  PhasePatchDto,
  PhasePlanDto,
  PermitStepDto,
  PhaseStatusDto,
  PhotoMetaDto,
  PlanDto,
  ResolveProblemDto,
  ReviewDto,
  SetBlocksDto,
  SetOptionDto,
  SetQuantitiesDto,
  StepDoneDto,
  StepTitleDto,
  SubmitReportDto,
} from './dto/terreni.dto';
import { TerreniArchiveService } from './terreni-archive.service';
import { TerreniEventsService } from './terreni-events.service';
import { TerreniProjectsService } from './terreni-projects.service';
import { TerreniReportersService } from './terreni-reporters.service';
import {
  MAX_PHOTO_BYTES,
  TerreniReportsService,
} from './terreni-reports.service';
import { TerreniPdfService } from './terreni-pdf.service';
import { raportiV2Enabled } from './terreni-raporti-flag';
import { TerreniSheetService } from './terreni-sheet.service';
import { TerreniStreamService } from './terreni-stream.service';
import { TerreniTemplateService } from './terreni-template.service';
import { CurrentTerreni, TerreniAccess, TerreniContext } from './terreni.guard';

const PHASE_CODE = /^[PF]\d{1,2}$/;
const STEP_CODE = /^[PF]\d{1,2}\.H?\d{1,2}$/;
const OPTION_KEY = /^[a-z]{2,30}$/;

export const phaseCode = (value: string) => {
  if (!PHASE_CODE.test(value)) {
    throw new BadRequestException('Kodi i fazës nuk është i vlefshëm');
  }
  return value;
};
export const stepCode = (value: string) => {
  if (!STEP_CODE.test(value)) {
    throw new BadRequestException('Kodi i nënfazës nuk është i vlefshëm');
  }
  return value;
};
const optionKey = (value: string) => {
  if (!OPTION_KEY.test(value)) {
    throw new BadRequestException('Opsioni nuk është i vlefshëm');
  }
  return value;
};

// Multipart text: numbers and booleans arrive as strings.
export const formPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

/** A built PDF as a download. */
const sendPdf = (res: Response, pdf: { buffer: Buffer; filename: string }) => {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${pdf.filename}"`,
    'Content-Length': String(pdf.buffer.length),
    'Cache-Control': 'private, no-store',
  });
  res.end(pdf.buffer);
};

/** The "photo" part of a photo upload (content checked by the storage). */
export const PhotoUploadInterceptor = () =>
  applyDecorators(
    UseFilters(TerreniUploadErrorsFilter),
    UseInterceptors(
      FileInterceptor('photo', {
        limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 5 },
      }),
      CleanupUploadsInterceptor,
    ),
  );

// Terreni · Projekte në tokë, for the office (docs/terreni-toke/api.md).
// Every route needs a login (AuthGuard) and a Terreni capability
// (TerreniGuard, docs/terreni-toke/access-matrix.md). Field workers are
// refused here except where marked @FieldWorkerAllowed(): their routes
// are /terreni/my/* (TerreniMyController).
@ApiTags('Terreni')
@Controller('terreni')
export class TerreniController {
  constructor(
    private readonly template: TerreniTemplateService,
    private readonly projects: TerreniProjectsService,
    private readonly reports: TerreniReportsService,
    private readonly reporters: TerreniReportersService,
    private readonly events: TerreniEventsService,
    private readonly stream: TerreniStreamService,
    private readonly sheets: TerreniSheetService,
    private readonly archive: TerreniArchiveService,
    private readonly pdfs: TerreniPdfService,
  ) {}

  // ---------- Me, template ----------

  /** Get my Terreni access and capabilities */
  @FieldWorkerAllowed()
  @TerreniAccess('read')
  @Get('me')
  me(@CurrentTerreni() ctx: TerreniContext) {
    return this.projects.me(ctx);
  }

  /**
   * Get the ground-projects blueprint
   *
   * The template "toke-v1": 19 phases, 51 sub-steps, 51 engineer checks
   * with their Propozim status, options, sections, quantity keys.
   */
  @FieldWorkerAllowed()
  @TerreniAccess('read')
  @Get('template')
  templateView(@Query('code') code?: string) {
    // ?code=kulm-v1: the roof template ("Fazat e punës" of a roof project).
    return this.template.view(
      code && /^[a-z]+-v\d+$/.test(code) ? code : undefined,
    );
  }

  /** Approve or delete an engineer-check proposal (template level) */
  @TerreniAccess('manage')
  @Post('template/checks/:checkId/decide')
  @HttpCode(200)
  decideCheck(
    @Param('checkId', ParseIntPipe) checkId: number,
    @Body() dto: DecideCheckDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.template.decideCheck(checkId, dto, ctx);
  }

  // ---------- Lists ----------

  /** List the projects in Terreni (every mount type, with progress) */
  @TerreniAccess('read')
  @Get('projects')
  list(@CurrentTerreni() ctx: TerreniContext) {
    return this.projects.list(ctx);
  }

  // ---------- Arkivi i raporteve (Raporti v2) ----------

  /**
   * One work day of the archive
   *
   * The day's reports grouped by project, the counters, and the projects
   * without a work report (a day without work, or a field phase in work
   * and nothing sent). Admins, engineers and logistics (read only). 404
   * while TERRENI_RAPORTI_V2 is off.
   */
  @TerreniAccess('archive')
  @Get('archive/day')
  archiveDay(@Query('date') date: string) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    return this.archive.day(date ?? '');
  }

  /** The archive day as a PDF: the day, then every report's sheet with its photos (Raporti v2; reviewers only, SPEC §7) */
  @TerreniAccess('review')
  @Get('archive/day/pdf')
  async archiveDayPdf(
    @Query('date') date: string,
    @CurrentTerreni() ctx: TerreniContext,
    @Res() res: Response,
  ) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    sendPdf(res, await this.pdfs.day(date ?? '', ctx));
  }

  /** The archive's month calendar: reports per work day, and the days with a returned report or a problem */
  @TerreniAccess('archive')
  @Get('archive/month')
  archiveMonth(@Query('month') month: string) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    return this.archive.month(month ?? '');
  }

  /** Find reports by number ("26", "nr. 26") or by words of the note */
  @TerreniAccess('archive')
  @Get('archive/search')
  archiveSearch(@Query('q') q: string) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    return this.archive.search(q ?? '');
  }

  /** List the field reports waiting for review */
  @TerreniAccess('review')
  @Get('review-queue')
  reviewQueue(@CurrentTerreni() ctx: TerreniContext) {
    return this.reports.reviewQueue(ctx);
  }

  // ---------- One project ----------

  /** Get a project's blueprint view (phases, steps, checks, progress, problems, members) */
  @TerreniAccess('read')
  @Get('projects/:projectId')
  detail(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.detail(projectId, ctx);
  }

  /** Raporti v2: the unit grids of the report form, with the units already accepted. */
  @TerreniAccess('report')
  @Get('projects/:projectId/form-units')
  formUnits(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    return this.projects.formUnits(projectId, ctx);
  }

  /** Get the Harta (tables and trench segments) */
  @TerreniAccess('read')
  @Get('projects/:projectId/harta')
  harta(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.harta(projectId, ctx);
  }

  /**
   * Instantiate the blueprint on a ground project
   *
   * Creates the project's phases, steps, checks, tables and trench
   * segments from the template. Refuses a non-TOKE project. Idempotent:
   * a project that already has it gets it back unchanged.
   */
  @TerreniAccess('manage')
  @Post('projects/:projectId/blueprint')
  @HttpCode(200)
  instantiate(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: InstantiateBlueprintDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.instantiate(projectId, dto, ctx);
  }

  /** Turn a project option (kontejneri, rrethoja, trafostacioni) on or off */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/options/:key')
  setOption(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('key') key: string,
    @Body() dto: SetOptionDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setOption(projectId, optionKey(key), dto, ctx);
  }

  /** Set the project quantities (the targets of the field phases) */
  @TerreniAccess('manage')
  @Put('projects/:projectId/quantities')
  setQuantities(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: SetQuantitiesDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setQuantities(projectId, dto, ctx);
  }

  /** Set the blocks (regenerates the tables of the Harta) */
  @TerreniAccess('manage')
  @Put('projects/:projectId/blocks')
  setBlocks(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: SetBlocksDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setBlocks(projectId, dto, ctx);
  }

  /** Set the plan: workdays, field dates, phase plan dates */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/plan')
  setPlan(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: PlanDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    for (const p of dto.phases ?? []) phaseCode((p as PhasePlanDto).code);
    return this.projects.setPlan(projectId, dto, ctx);
  }

  /** Set a project's mount type (TOKE, KULM, FABRIKE, SHTEPI) */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/mount-type')
  setMountType(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: MountTypeDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setMountType(projectId, dto, ctx);
  }

  /** Set one step of "Leja dhe kyçja" (roof projects): status, date, note */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/permit/:code')
  setPermitStep(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: PermitStepDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    if (!/^K\d{1,2}$/.test(code)) {
      throw new BadRequestException('Kodi i hapit nuk është i vlefshëm');
    }
    return this.projects.setPermitStep(projectId, code, dto, ctx);
  }

  // ---------- Phases, steps, checks ----------

  /** Mark a phase done, or reopen it (override with reason, audited) */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/phases/:code/status')
  setPhaseStatus(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: PhaseStatusDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setPhaseStatus(projectId, phaseCode(code), dto, ctx);
  }

  /** Edit a phase: responsible, notes */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/phases/:code')
  patchPhase(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: PhasePatchDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.patchPhase(projectId, phaseCode(code), dto, ctx);
  }

  /** Tick or untick a check sub-step (office phases and field check steps) */
  @TerreniAccess('review')
  @Patch('projects/:projectId/steps/:code/done')
  setStepDone(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: StepDoneDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setStepDone(projectId, stepCode(code), dto, ctx);
  }

  /** Rename an "Etj." slot for this project */
  @TerreniAccess('manage')
  @Patch('projects/:projectId/steps/:code/title')
  setStepTitle(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: StepTitleDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setStepTitle(projectId, stepCode(code), dto, ctx);
  }

  /** Tick or untick an engineer check of a project phase */
  @TerreniAccess('review')
  @Patch('checks/:checkId')
  setCheck(
    @Param('checkId', ParseIntPipe) checkId: number,
    @Body() dto: CheckDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setCheck(checkId, dto, ctx);
  }

  // ---------- Problems ----------

  /** List a project's problems (?status=HAPUR|ZGJIDHUR) */
  @TerreniAccess('read')
  @Get('projects/:projectId/problems')
  problems(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Query('status') status: string | undefined,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.problems(
      projectId,
      parseEnum('status', status, {
        HAPUR: 'HAPUR',
        ZGJIDHUR: 'ZGJIDHUR',
      } as const),
      ctx,
    );
  }

  /** Open a problem by hand */
  @TerreniAccess('review')
  @Post('projects/:projectId/problems')
  openProblem(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: OpenProblemDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    if (dto.phaseCode) phaseCode(dto.phaseCode);
    return this.projects.openProblem(projectId, dto, ctx);
  }

  /** Resolve a problem */
  @TerreniAccess('review')
  @Post('problems/:problemId/resolve')
  @HttpCode(200)
  resolveProblem(
    @Param('problemId', ParseIntPipe) problemId: number,
    @Body() dto: ResolveProblemDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.resolveProblem(problemId, dto, ctx);
  }

  // ---------- Members ----------

  /** List the project's field team */
  @TerreniAccess('read')
  @Get('projects/:projectId/members')
  members(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.members(projectId, ctx);
  }

  /** Replace the project's field team (a reporter belongs to one project) */
  @TerreniAccess('manage')
  @Put('projects/:projectId/members')
  setMembers(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: MembersDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.projects.setMembers(projectId, dto, ctx);
  }

  // ---------- Reporters (phone + PIN logins), staff ----------

  /** List the field reporters (phone + PIN logins) with their project */
  @TerreniAccess('manage')
  @Get('reporters')
  listReporters() {
    return this.reporters.findAll();
  }

  /** Add a field reporter (phone + PIN), attached to a project */
  @TerreniAccess('manage')
  @Post('reporters')
  createReporter(
    @Body() dto: CreateReporterDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reporters.create(dto, ctx);
  }

  /** Update a field reporter: name, phone, PIN, contractor, project, active */
  @TerreniAccess('manage')
  @Patch('reporters/:id')
  updateReporter(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReporterDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reporters.update(id, dto, ctx);
  }

  /** List the active office logins (for the members picker) */
  @TerreniAccess('manage')
  @Get('staff')
  staff() {
    return this.reporters.staff();
  }

  // ---------- Audit ----------

  /** Read a project's Terreni audit (admins) */
  @TerreniAccess('audit')
  @Get('projects/:projectId/audit')
  audit(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Query('cursor') cursor: string | undefined,
    @Query('limit') limit: string | undefined,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    const size = parseWholeNumber('limit', limit) ?? 50;
    return this.projects.audit(
      projectId,
      cursor || undefined,
      Math.min(Math.max(size, 1), 200),
      ctx,
    );
  }

  // ---------- Reports ----------

  /** List a project's field reports (?phase=F3&status=SENT&cursor=&limit=) */
  @TerreniAccess('read')
  @Get('projects/:projectId/reports')
  projectReports(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Query('phase') phase: string | undefined,
    @Query('status') status: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @Query('limit') limit: string | undefined,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    const size = parseWholeNumber('limit', limit) ?? 20;
    return this.reports.findPage(
      projectId,
      {
        phase: phase ? phaseCode(phase) : undefined,
        status: parseEnum('status', status, {
          SENT: 'SENT',
          APPROVED: 'APPROVED',
          REJECTED: 'REJECTED',
        } as const),
        cursor: cursor || undefined,
        limit: Math.min(Math.max(size, 1), 50),
      },
      ctx,
    );
  }

  /**
   * Submit a field report as staff
   *
   * JSON (SubmitReportInput): the client-made UUID and clientId make it
   * idempotent — the same report sent twice is one report. Answers the
   * cap/order warnings; photos are uploaded afterwards, one by one.
   */
  @TerreniAccess('report')
  @Post('projects/:projectId/reports')
  submit(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: SubmitReportDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reports.submit(projectId, dto, ctx);
  }

  /** Check a report before sending it (warnings and errors, nothing saved) */
  @TerreniAccess('report')
  @Post('projects/:projectId/reports/check')
  @HttpCode(200)
  check(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: SubmitReportDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reports.check(projectId, dto, ctx);
  }

  /** Get one field report */
  @TerreniAccess('read')
  @Get('reports/:reportId')
  report(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reports.findOne(reportId, ctx);
  }

  /**
   * The report sheet (Raporti v2)
   *
   * Everything the report sheet shows: number, status as read ("miratuar
   * me korrigjim"), the four cards, the checks, the work per sub-phase
   * before → after, "Ku u punua", photos, the report's flow. 404 while
   * TERRENI_RAPORTI_V2 is off.
   */
  @TerreniAccess('read')
  @Get('reports/:reportId/sheet')
  reportSheet(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    return this.sheets.sheet(reportId, ctx);
  }

  /**
   * One report as a PDF: the sheet without its buttons, photos included
   * (Raporti v2). Reviewers only (SPEC §7: logistics reads, does not export).
   */
  @TerreniAccess('review')
  @Get('reports/:reportId/pdf')
  async reportPdf(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentTerreni() ctx: TerreniContext,
    @Res() res: Response,
  ) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    sendPdf(res, await this.pdfs.report(reportId, ctx));
  }

  /**
   * Mark a waiting report as opened (Raporti v2)
   *
   * The first reviewer to open it is written down for "Rrjedha e
   * raportit"; later opens change nothing. 404 while the flag is off.
   */
  @TerreniAccess('review')
  @Post('reports/:reportId/open')
  @HttpCode(200)
  openReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    if (!raportiV2Enabled()) throw new NotFoundException();
    return this.sheets.markOpened(reportId, ctx);
  }

  /**
   * Upload one photo of a report
   *
   * multipart/form-data: photo (JPG, PNG, WEBP or HEIC, 10 MB), takenAt?,
   * caption?. Idempotent per clientPhotoId; only while the report is SENT.
   */
  @TerreniAccess('report')
  @Put('reports/:reportId/photos/:clientPhotoId')
  @PhotoUploadInterceptor()
  uploadPhoto(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Param('clientPhotoId') clientPhotoId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body(formPipe) meta: PhotoMetaDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    if (!file)
      throw new BadRequestException('Dërgoni foton në fushën "photo".');
    return this.reports.uploadPhoto(reportId, clientPhotoId, file, meta, ctx);
  }

  /**
   * Review a field report
   *
   * APPROVED applies the lines (once, in one transaction) and recomputes
   * the phase and the Harta; REJECTED keeps the report with the note.
   */
  @TerreniAccess('review')
  @Post('reports/:reportId/review')
  @HttpCode(200)
  review(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() dto: ReviewDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reports.review(reportId, dto, ctx);
  }

  /**
   * Download a report photo
   *
   * Public, because <img src> cannot send the login token; the link is
   * signed (1 hour).
   */
  @Public()
  @Get('photos/:photoId/content')
  async photoContent(
    @Param('photoId', ParseIntPipe) photoId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.reports.verifyPhotoLink(photoId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e fotos është e pavlefshme ose ka skaduar',
      );
    }
    const file = await this.reports.photoContent(photoId);
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'",
    });
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      disposition: 'inline',
      length: file.size,
    });
  }

  // ---------- Live events ----------

  /** Get a token for the live updates stream (60 s) */
  @FieldWorkerAllowed()
  @TerreniAccess('read')
  @Post('events/token')
  @HttpCode(200)
  eventsToken(@CurrentUserId() userId: number) {
    return this.events.issueToken(userId);
  }

  /**
   * Stream live Terreni updates
   *
   * GET /terreni/events?token=… (text/event-stream). Public: the token is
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
}
