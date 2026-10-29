import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DealOutcome, DealPhase, ProjectStage } from '@prisma/client';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseEnum, parseWholeNumber } from '../../common/query';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectStatus } from './project-insights';
import { ProjectsService } from './projects.service';

// /projects: the projects themselves. Everything inside a project lives in
// ProjectsWorkspaceController.
@ApiTags('Projects')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  /**
   * Create a project
   *
   * { title, partnerId | newClient, siteType, … } -> the new project (201)
   */
  @Post()
  create(@Body() dto: CreateProjectDto, @CurrentUserId() userId: number) {
    return this.projectsService.create(dto, userId);
  }

  /**
   * List projects
   *
   * /projects?stage=INSTALLATION&status=LATE&q=prishtin
   * Older pages also filter by phase, outcome, partnerId, managerId.
   */
  @Get()
  findAll(
    @Query('stage') stage?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('phase') phase?: string,
    @Query('outcome') outcome?: string,
    @Query('partnerId') partnerId?: string,
    @Query('managerId') managerId?: string,
  ) {
    return this.projectsService.findAll({
      stage: parseEnum('stage', stage, ProjectStage),
      status: parseEnum('status', status, ProjectStatus),
      q,
      phase: parseEnum('phase', phase, DealPhase),
      outcome: parseEnum('outcome', outcome, DealOutcome),
      partnerId: parseWholeNumber('partnerId', partnerId),
      managerId: parseWholeNumber('managerId', managerId),
    });
  }

  /** Get a project */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.projectsService.findOne(id);
  }

  /**
   * Update a project's details
   *
   * Details only; the stage moves with POST /projects/:id/stage.
   */
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProjectDto,
    @CurrentUserId() userId: number,
  ) {
    return this.projectsService.update(id, dto, userId);
  }

  /**
   * Delete a project
   *
   * 409 when the project has invoices; 400 without ?confirm=true.
   */
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('confirm') confirm?: string,
  ) {
    return this.projectsService.remove(id, confirm === 'true');
  }
}
