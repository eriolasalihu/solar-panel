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
import { ApiTags } from '@nestjs/swagger';
import { LeadSource, LeadStatus } from '@prisma/client';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { ConvertLeadDto } from './dto/convert-lead.dto';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { LeadsService } from './leads.service';
import { parseEnum } from '../../common/query';

// Every route here starts with /leads
@ApiTags('Leads')
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  /** Add a lead */
  @Post()
  create(@Body() dto: CreateLeadDto) {
    return this.leadsService.create(dto);
  }

  /**
   * List leads
   *
   * Optional filters: /leads?status=NEW&source=WEBSITE
   */
  @Get()
  findAll(@Query('status') status?: string, @Query('source') source?: string) {
    return this.leadsService.findAll({
      status: parseEnum('status', status, LeadStatus),
      source: parseEnum('source', source, LeadSource),
    });
  }

  /** Get a lead */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.leadsService.findOne(id);
  }

  /** Update a lead */
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateLeadDto) {
    return this.leadsService.update(id, dto);
  }

  /** Delete a lead */
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.leadsService.remove(id);
  }

  /**
   * Convert a lead into a client
   *
   * Lead -> Partner (+ Contact, + optional Project). 200: returns all three.
   */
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
