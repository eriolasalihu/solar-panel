import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { parseWholeNumber } from '../../common/query';
import { FieldWorkerAllowed } from '../../middlewares/auth/field-worker.decorator';
import { PhotoMetaDto, SubmitReportDto } from './dto/terreni.dto';
import { TerreniProjectsService } from './terreni-projects.service';
import { TerreniReportsService } from './terreni-reports.service';
import { formPipe, PhotoUploadInterceptor } from './terreni.controller';
import { CurrentTerreni, TerreniAccess, TerreniContext } from './terreni.guard';

// The field reporter's app (/raportuesi): the only /terreni routes a
// FIELD_WORKER may call (plus GET /terreni/me, /terreni/template and the
// events token). Everything is scoped to the one project the caller is a
// RAPORTUES member of; a report for any other project is refused. Staff
// may call these too when they are members (they see that project).
@FieldWorkerAllowed()
@ApiTags('Terreni: my project')
@Controller('terreni/my')
export class TerreniMyController {
  constructor(
    private readonly projects: TerreniProjectsService,
    private readonly reports: TerreniReportsService,
  ) {}

  /**
   * Get my reporter home
   *
   * My project, today, the field phases in progress (big cards), every
   * phase I may report on with its steps, my last reports.
   */
  @TerreniAccess('read')
  @Get('context')
  context(@CurrentTerreni() ctx: TerreniContext) {
    return this.projects.reporterContext(ctx);
  }

  /** Get my project's blueprint view (read-only, same shape as the office) */
  @TerreniAccess('read')
  @Get('project')
  async project(@CurrentTerreni() ctx: TerreniContext) {
    const projectId = await this.projects.memberProjectId(ctx);
    return this.projects.detail(projectId, ctx);
  }

  /** List my field reports (?limit=, newest first) */
  @TerreniAccess('read')
  @Get('reports')
  myReports(
    @Query('limit') limit: string | undefined,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    const size = parseWholeNumber('limit', limit) ?? 20;
    return this.reports.findMine(Math.min(Math.max(size, 1), 100), ctx);
  }

  /** Get one of my field reports */
  @TerreniAccess('read')
  @Get('reports/:reportId')
  myReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.reports.findOne(reportId, ctx);
  }

  /**
   * Submit a field report for my project
   *
   * JSON (SubmitReportInput). Idempotent on (me, clientId): the offline
   * queue may send it again. Photos follow, one by one.
   */
  @TerreniAccess('report')
  @Post('reports')
  async submit(
    @Body() dto: SubmitReportDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    const projectId = await this.projects.memberProjectId(ctx);
    return this.reports.submit(projectId, dto, ctx);
  }

  /** Check a report before sending it (nothing saved) */
  @TerreniAccess('report')
  @Post('reports/check')
  @HttpCode(200)
  async check(
    @Body() dto: SubmitReportDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    const projectId = await this.projects.memberProjectId(ctx);
    return this.reports.check(projectId, dto, ctx);
  }

  /** Upload one photo of my report (multipart "photo", idempotent per clientPhotoId) */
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
}
