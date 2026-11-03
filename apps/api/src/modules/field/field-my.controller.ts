import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UploadedFiles,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthedRequest } from '../../middlewares/auth/auth.guard';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { FieldWorkerAllowed } from '../../middlewares/auth/field-worker.decorator';
import { parseWholeNumber } from '../../common/query';
import { SaveDraftDto } from './dto/draft.dto';
import { ReportFormDto } from './dto/report-form.dto';
import { FieldDraftsService } from './field-drafts.service';
import { processView } from './field-process';
import { FieldReportsService } from './field-reports.service';
import { ReportUploadsInterceptor, toUploads } from './field-uploads';
import { FieldService } from './field.service';
import { FieldWeatherService } from './field-weather.service';
import { formPipe } from './field.controller';

type Files = Record<string, Express.Multer.File[] | undefined> | undefined;

// The field worker's app (/terren): the only routes a FIELD_WORKER may call
// besides GET /auth/me, /notifications and the field events. Everything is
// scoped to the caller: their assigned projects, their own reports.
// (Staff may call these too; they see their own assignments/reports.)
@FieldWorkerAllowed()
@ApiTags('Field: my work')
@Controller('field/my')
export class FieldMyController {
  constructor(
    private readonly field: FieldService,
    private readonly reports: FieldReportsService,
    private readonly drafts: FieldDraftsService,
    private readonly weather: FieldWeatherService,
  ) {}

  /** List my report drafts */
  @Get('drafts')
  myDrafts(@CurrentUserId() userId: number) {
    return this.drafts.list(userId);
  }

  /**
   * Save my report draft
   *
   * Upsert by key ("{projectId}:{phase}:{yyyy-MM-dd}" or "report:{id}").
   */
  @Put('drafts')
  saveDraft(@CurrentUserId() userId: number, @Body() dto: SaveDraftDto) {
    return this.drafts.save(userId, dto);
  }

  /** Delete my report draft */
  @Delete('drafts/:key')
  @HttpCode(204)
  async deleteDraft(
    @CurrentUserId() userId: number,
    @Param('key') key: string,
  ) {
    await this.drafts.remove(userId, key);
  }

  /** List my assigned projects */
  @Get('projects')
  projects(@CurrentUserId() userId: number) {
    return this.field.workerProjects(userId);
  }

  /**
   * Get the weather forecast for one of my sites
   *
   * The weather of one of the worker's sites (assigned projects only).
   */
  @Get('projects/:projectId/weather')
  weatherOf(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentUserId() userId: number,
  ) {
    return this.weather.forProject(projectId, userId);
  }

  /**
   * Get the field process template
   *
   * The same template as GET /field/process.
   */
  @Get('process')
  process() {
    return processView();
  }

  /**
   * List products I can ask for
   *
   * Products for "Çka nevojitet" (name, unit, photo; no prices).
   */
  @Get('products')
  products() {
    return this.field.products();
  }

  /**
   * List my field reports
   *
   * /field/my/reports?projectId=3
   */
  @Get('reports')
  myReports(
    @CurrentUserId() userId: number,
    @Query('projectId') projectId?: string,
  ) {
    return this.reports.findMine(
      userId,
      parseWholeNumber('projectId', projectId),
    );
  }

  /** Get one of my field reports */
  @Get('reports/:id')
  myReport(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.reports.findMineOne(userId, id);
  }

  /**
   * Submit a field report
   *
   * multipart/form-data: projectId, phase, date?, zone, workDone, values,
   * problems?, needs?, needLines?, planTomorrow?, photos[] + photoMeta,
   * problemPhotos[] + problemPhotoMeta?, files[] + fileMeta?, voice?,
   * voiceSeconds?. A second report for the same project/phase/day edits the
   * open one.
   */
  @Post('reports')
  @ReportUploadsInterceptor()
  submit(
    @Body(formPipe) dto: ReportFormDto,
    @UploadedFiles() files: Files,
    @Req() req: AuthedRequest,
  ) {
    return this.reports.submit(
      { id: req.user.sub, kind: req.userKind! },
      dto,
      toUploads(files),
    );
  }

  /**
   * Edit my field report
   *
   * Own report while SUBMITTED or RETURNED (RETURNED -> SUBMITTED, revision
   * + 1). Same multipart; plus removeFileIds to delete photos/files.
   */
  @Patch('reports/:id')
  @ReportUploadsInterceptor()
  edit(
    @Param('id', ParseIntPipe) id: number,
    @Body(formPipe) dto: ReportFormDto,
    @UploadedFiles() files: Files,
    @Req() req: AuthedRequest,
  ) {
    return this.reports.edit(
      { id: req.user.sub, kind: req.userKind! },
      id,
      dto,
      toUploads(files),
    );
  }
}
