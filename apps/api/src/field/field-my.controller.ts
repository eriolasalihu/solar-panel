import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFiles,
} from '@nestjs/common';
import { AuthedRequest } from '../auth/auth.guard';
import { CurrentUserId } from '../auth/current-user.decorator';
import { FieldWorkerAllowed } from '../auth/field-worker.decorator';
import { parseWholeNumber } from '../common/query';
import { ReportFormDto } from './dto/report-form.dto';
import { processView } from './field-process';
import { FieldReportsService } from './field-reports.service';
import { ReportUploadsInterceptor, toUploads } from './field-uploads';
import { FieldService } from './field.service';
import { formPipe } from './field.controller';

type Files = Record<string, Express.Multer.File[] | undefined> | undefined;

// The field worker's app (/terren): the only routes a FIELD_WORKER may call
// besides GET /auth/me, /notifications and the field events. Everything is
// scoped to the caller: their assigned projects, their own reports.
// (Staff may call these too; they see their own assignments/reports.)
@FieldWorkerAllowed()
@Controller('field/my')
export class FieldMyController {
  constructor(
    private readonly field: FieldService,
    private readonly reports: FieldReportsService,
  ) {}

  @Get('projects')
  projects(@CurrentUserId() userId: number) {
    return this.field.workerProjects(userId);
  }

  // The same template as GET /field/process.
  @Get('process')
  process() {
    return processView();
  }

  // Products for "Çka nevojitet" (name, unit, photo; no prices).
  @Get('products')
  products() {
    return this.field.products();
  }

  // /field/my/reports?projectId=3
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

  @Get('reports/:id')
  myReport(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.reports.findMineOne(userId, id);
  }

  // multipart/form-data: projectId, phase, date?, zone, workDone, values,
  // problems?, needs?, needLines?, planTomorrow?, photos[] + photoMeta,
  // problemPhotos[] + problemPhotoMeta?, files[] + fileMeta?, voice?,
  // voiceSeconds?. A second report for the same project/phase/day edits the
  // open one.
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

  // Own report while SUBMITTED or RETURNED (RETURNED -> SUBMITTED, revision
  // + 1). Same multipart; plus removeFileIds to delete photos/files.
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
