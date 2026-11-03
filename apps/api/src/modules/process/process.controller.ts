import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DealPhase } from '@prisma/client';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseEnum } from '../../common/query';
import { TEMPLATE_FIELDS } from '../../common/template';
import {
  CreatePhaseDutyDto,
  CreateTemplateDto,
  RenderTemplateDto,
  UpdatePhaseDutyDto,
  UpdatePhaseInfoDto,
  UpdateTemplateDto,
} from './dto/process.dto';
import { ProcessService } from './process.service';

// The Process map (/process/...) and document templates (/templates).
@ApiTags('Process')
@Controller()
export class ProcessController {
  constructor(private readonly process: ProcessService) {}

  /** List the process phases */
  @Get('process/phases')
  phases() {
    return this.process.phases();
  }

  /** Update a phase's description */
  @Patch('process/phases/:phase')
  updatePhaseInfo(
    @Param('phase') phase: string,
    @Body() dto: UpdatePhaseInfoDto,
  ) {
    return this.process.updatePhaseInfo(
      parseEnum('phase', phase, DealPhase)!,
      dto,
    );
  }

  /** Add a phase duty */
  @Post('process/duties')
  createDuty(@Body() dto: CreatePhaseDutyDto) {
    return this.process.createDuty(dto);
  }

  /** Update a phase duty */
  @Patch('process/duties/:id')
  updateDuty(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePhaseDutyDto,
  ) {
    return this.process.updateDuty(id, dto);
  }

  /** Delete a phase duty */
  @Delete('process/duties/:id')
  removeDuty(@Param('id', ParseIntPipe) id: number) {
    return this.process.removeDuty(id);
  }

  /**
   * List document templates
   *
   * Templates
   */
  @Get('templates')
  findTemplates() {
    return this.process.findTemplates();
  }

  /**
   * List the placeholders templates can use
   *
   * The {{placeholders}} templates can use, for the editor's help text.
   */
  @Get('templates/fields')
  fields() {
    return TEMPLATE_FIELDS;
  }

  /** Get a document template */
  @Get('templates/:id')
  findTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.process.findTemplate(id);
  }

  /** Add a document template */
  @Post('templates')
  createTemplate(@Body() dto: CreateTemplateDto) {
    return this.process.createTemplate(dto);
  }

  /** Update a document template */
  @Patch('templates/:id')
  updateTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.process.updateTemplate(id, dto);
  }

  /** Delete a document template */
  @Delete('templates/:id')
  removeTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.process.removeTemplate(id);
  }

  /**
   * Fill a template for a project
   *
   * Fill a template for a deal: { "projectId": 3 }.
   */
  @Post('templates/:id/render')
  render(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RenderTemplateDto,
    @CurrentUserId() userId: number,
  ) {
    return this.process.renderTemplate(id, dto, userId);
  }
}
