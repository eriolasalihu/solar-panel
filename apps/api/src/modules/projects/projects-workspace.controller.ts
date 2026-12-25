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
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UploadedFiles,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  FileFieldsInterceptor,
  FileInterceptor,
} from '@nestjs/platform-express';
import { IssueStatus, ProjectFileKind, ProjectStage } from '@prisma/client';
import { Response } from 'express';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { parseEnum } from '../../common/query';
import {
  CreateChecklistItemDto,
  CreateStageNoteDto,
  UpdateChecklistItemDto,
} from './dto/checklist.dto';
import { CreateProjectEventDto, UpdateProjectEventDto } from './dto/event.dto';
import { CreateProjectIssueDto, UpdateProjectIssueDto } from './dto/issue.dto';
import { ChangeStageDto } from './dto/project-stage.dto';
import { CreateProjectReportDto, UploadProjectFileDto } from './dto/upload.dto';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import {
  MAX_REPORT_PHOTOS,
  ProjectFilesStorage,
} from '../../integrations/storage/project-files.storage';
import { ownerKartelaEnabled } from './owner-kartela-flag';
import { ProjectWorkService } from './project-work.service';
import { ProjectsService } from './projects.service';
import { UploadErrorsFilter } from '../../middlewares/upload/upload-errors.filter';

// The Projects workspace: /projects/stages, /projects/overview and
// everything inside a project (stage, checklist, plan, reports, files,
// problems, history). Registered before ProjectsController so the fixed
// paths (/projects/overview, /projects/issues…) win over /projects/:id.
@ApiTags('Projects: workspace')
@Controller('projects')
export class ProjectsWorkspaceController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly work: ProjectWorkService,
    private readonly storage: ProjectFilesStorage,
  ) {}

  /** List the project stages */
  @Get('stages')
  stages() {
    return this.projects.stages();
  }

  /**
   * Whether the owner's project page is on (OWNER_KARTELA)
   *
   * -> { enabled }. The web shows it to owners and admins only.
   */
  @Get('kartela')
  kartela() {
    return { enabled: ownerKartelaEnabled() };
  }

  /**
   * Get the projects overview for a week
   *
   * /projects/overview?week=2026-10-05 (any day of the week; default this week)
   */
  @Get('overview')
  overview(@Query('week') week?: string) {
    return this.projects.overview(week);
  }

  /**
   * List problems across all projects
   *
   * All projects' problems: /projects/issues?status=OPEN
   */
  @Get('issues')
  findIssues(@Query('status') status?: string) {
    return this.work.findIssues(parseEnum('status', status, IssueStatus));
  }

  /** Move a project to another stage */
  @Post(':id/stage')
  @HttpCode(200)
  changeStage(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeStageDto,
    @CurrentUserId() userId: number,
  ) {
    return this.projects.changeStage(id, dto, userId);
  }

  /**
   * Get a stage summary
   *
   * Everything that happened while the project was in one stage:
   * /projects/3/stage-summary?stage=OFFER
   */
  @Get(':id/stage-summary')
  stageSummary(
    @Param('id', ParseIntPipe) id: number,
    @Query('stage') stage: string | undefined,
  ) {
    const parsed = parseEnum('stage', stage, ProjectStage);
    if (!parsed) throw new BadRequestException('Zgjidhni fazën');
    return this.work.stageSummary(id, parsed);
  }

  /**
   * Download a stage summary as PDF
   *
   * The same stage as a PDF to download: /projects/3/stage-summary/pdf?stage=OFFER
   */
  @Get(':id/stage-summary/pdf')
  async stagePdf(
    @Param('id', ParseIntPipe) id: number,
    @Query('stage') stage: string | undefined,
    @Res() res: Response,
  ) {
    const parsed = parseEnum('stage', stage, ProjectStage);
    if (!parsed) throw new BadRequestException('Zgjidhni fazën');
    const { buffer, filename } = await this.work.stagePdf(id, parsed);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  /** Add a checklist item */
  @Post(':id/checklist')
  addChecklistItem(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateChecklistItemDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.addChecklistItem(id, dto, userId);
  }

  /** Update a checklist item */
  @Patch('checklist/:itemId')
  updateChecklistItem(
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: UpdateChecklistItemDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.updateChecklistItem(itemId, dto, userId);
  }

  /** Delete a checklist item */
  @Delete('checklist/:itemId')
  removeChecklistItem(@Param('itemId', ParseIntPipe) itemId: number) {
    return this.work.removeChecklistItem(itemId);
  }

  /** Add a stage note */
  @Post(':id/stage-notes')
  addStageNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateStageNoteDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.addStageNote(id, dto, userId);
  }

  /**
   * Delete a stage note
   *
   * Only its author or a stock ADMIN.
   */
  @Delete('stage-notes/:noteId')
  removeStageNote(
    @Param('noteId', ParseIntPipe) noteId: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.removeStageNote(noteId, userId);
  }

  /** Add a project event */
  @Post(':id/events')
  addEvent(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateProjectEventDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.addEvent(id, dto, userId);
  }

  /** Update a project event */
  @Patch('events/:eventId')
  updateEvent(
    @Param('eventId', ParseIntPipe) eventId: number,
    @Body() dto: UpdateProjectEventDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.updateEvent(eventId, dto, userId);
  }

  /** Delete a project event */
  @Delete('events/:eventId')
  removeEvent(@Param('eventId', ParseIntPipe) eventId: number) {
    return this.work.removeEvent(eventId);
  }

  /** Report a project problem */
  @Post(':id/issues')
  addIssue(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateProjectIssueDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.addIssue(id, dto, userId);
  }

  /**
   * Update or resolve a project problem
   *
   * Resolving needs { status: "RESOLVED", resolution: "…" }.
   */
  @Patch('issues/:issueId')
  updateIssue(
    @Param('issueId', ParseIntPipe) issueId: number,
    @Body() dto: UpdateProjectIssueDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.updateIssue(issueId, dto, userId);
  }

  /** List a project's reports */
  @Get(':id/reports')
  findReports(@Param('id', ParseIntPipe) id: number) {
    return this.work.findReports(id);
  }

  /**
   * Add a project report
   *
   * multipart/form-data: text + photos (0..10 images; "photos" or "photos[]")
   */
  @Post(':id/reports')
  @UseFilters(UploadErrorsFilter)
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'photos', maxCount: MAX_REPORT_PHOTOS },
      { name: 'photos[]', maxCount: MAX_REPORT_PHOTOS },
    ]),
    CleanupUploadsInterceptor,
  )
  addReport(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateProjectReportDto,
    @UploadedFiles()
    files: Record<string, Express.Multer.File[] | undefined> | undefined,
    @CurrentUserId() userId: number,
  ) {
    const photos = [...(files?.photos ?? []), ...(files?.['photos[]'] ?? [])];
    return this.work.addReport(id, dto, photos, userId);
  }

  /**
   * Delete a project report
   *
   * Only its author or a stock ADMIN.
   */
  @Delete('reports/:reportId')
  removeReport(
    @Param('reportId', ParseIntPipe) reportId: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.removeReport(reportId, userId);
  }

  /**
   * List a project's files
   *
   * /projects/3/files?kind=PHOTO
   */
  @Get(':id/files')
  findFiles(
    @Param('id', ParseIntPipe) id: number,
    @Query('kind') kind?: string,
  ) {
    return this.work.findFiles(id, parseEnum('kind', kind, ProjectFileKind));
  }

  /**
   * Upload a project file
   *
   * multipart/form-data: file + kind + category
   */
  @Post(':id/files')
  @UseFilters(UploadErrorsFilter)
  @UseInterceptors(FileInterceptor('file'), CleanupUploadsInterceptor)
  addFile(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UploadProjectFileDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUserId() userId: number,
  ) {
    return this.work.addFile(id, dto, file, userId);
  }

  /** Delete a project file */
  @Delete('files/:fileId')
  removeFile(
    @Param('fileId', ParseIntPipe) fileId: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.removeFile(fileId, userId);
  }

  /**
   * Download a project file
   *
   * The file itself. Public, because <img src> can't send the login token;
   * the link carries a signature that expires instead (see signedUrls()).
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
    if (!this.storage.verify(fileId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e skedarit është e pavlefshme ose ka skaduar',
      );
    }
    const file = await this.work.fileContent(fileId, download === '1');
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(file.stream, {
      type: file.mimeType,
      disposition: file.disposition,
      length: file.size,
    });
  }

  /** Get a project's history */
  @Get(':id/history')
  history(@Param('id', ParseIntPipe) id: number) {
    return this.work.history(id);
  }
}
