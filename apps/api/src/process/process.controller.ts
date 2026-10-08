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
import { DealPhase } from '@prisma/client';
import { CurrentUserId } from '../auth/current-user.decorator';
import { parseEnum } from '../common/query';
import { TEMPLATE_FIELDS } from '../common/template';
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
@Controller()
export class ProcessController {
  constructor(private readonly process: ProcessService) {}

  @Get('process/phases')
  phases() {
    return this.process.phases();
  }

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

  @Post('process/duties')
  createDuty(@Body() dto: CreatePhaseDutyDto) {
    return this.process.createDuty(dto);
  }

  @Patch('process/duties/:id')
  updateDuty(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePhaseDutyDto,
  ) {
    return this.process.updateDuty(id, dto);
  }

  @Delete('process/duties/:id')
  removeDuty(@Param('id', ParseIntPipe) id: number) {
    return this.process.removeDuty(id);
  }

  // Templates
  @Get('templates')
  findTemplates() {
    return this.process.findTemplates();
  }

  // The {{placeholders}} templates can use, for the editor's help text.
  @Get('templates/fields')
  fields() {
    return TEMPLATE_FIELDS;
  }

  @Get('templates/:id')
  findTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.process.findTemplate(id);
  }

  @Post('templates')
  createTemplate(@Body() dto: CreateTemplateDto) {
    return this.process.createTemplate(dto);
  }

  @Patch('templates/:id')
  updateTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.process.updateTemplate(id, dto);
  }

  @Delete('templates/:id')
  removeTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.process.removeTemplate(id);
  }

  // Fill a template for a deal: { "projectId": 3 }.
  @Post('templates/:id/render')
  render(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RenderTemplateDto,
    @CurrentUserId() userId: number,
  ) {
    return this.process.renderTemplate(id, dto, userId);
  }
}
