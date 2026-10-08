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
  Query,
} from '@nestjs/common';
import { LeadSource, LeadStatus } from '@prisma/client';
import { CurrentUserId } from '../auth/current-user.decorator';
import { ConvertLeadDto } from './dto/convert-lead.dto';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { LeadsService } from './leads.service';
import { parseEnum } from '../common/query';

// Every route here starts with /leads
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  create(@Body() dto: CreateLeadDto) {
    return this.leadsService.create(dto);
  }

  // Optional filters: /leads?status=NEW&source=WEBSITE
  @Get()
  findAll(@Query('status') status?: string, @Query('source') source?: string) {
    return this.leadsService.findAll({
      status: parseEnum('status', status, LeadStatus),
      source: parseEnum('source', source, LeadSource),
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.leadsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateLeadDto) {
    return this.leadsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.leadsService.remove(id);
  }

  // Lead -> Partner (+ Contact, + optional Project). 200: returns all three.
  @Post(':id/convert')
  @HttpCode(200)
  convert(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConvertLeadDto,
    @CurrentUserId() userId: number,
  ) {
    return this.leadsService.convert(id, dto, userId);
  }
}
