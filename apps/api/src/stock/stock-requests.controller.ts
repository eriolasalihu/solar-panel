import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { StockRequestStatus, StockRole } from '@prisma/client';
import { CurrentUserId } from '../auth/current-user.decorator';
import { parseEnum, parseWholeNumber } from '../common/query';
import {
  CreateStockRequestDto,
  IssueStockRequestDto,
  RejectStockRequestDto,
} from './dto/stock-request.dto';
import { CurrentStockRole, StockRoles } from './stock-roles.decorator';
import { StockRequestsService } from './stock-requests.service';

// Requests for material: /stock/requests
@Controller('stock/requests')
export class StockRequestsController {
  constructor(private readonly requests: StockRequestsService) {}

  // Optional filters: /stock/requests?status=PENDING&projectId=3
  @Get()
  @StockRoles('VIEWER')
  findAll(
    @Query('status') status?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.requests.findAll(
      parseEnum('status', status, StockRequestStatus),
      parseWholeNumber('projectId', projectId),
    );
  }

  @Post()
  @StockRoles('REQUESTER')
  create(@Body() dto: CreateStockRequestDto, @CurrentUserId() userId: number) {
    return this.requests.create(dto, userId);
  }

  // Reserves the quantity (409 if not enough free stock).
  @Post(':id/approve')
  @StockRoles('MANAGER')
  @HttpCode(200)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.requests.approve(id, userId);
  }

  @Post(':id/reject')
  @StockRoles('MANAGER')
  @HttpCode(200)
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectStockRequestDto,
    @CurrentUserId() userId: number,
  ) {
    return this.requests.reject(id, dto, userId);
  }

  // "Dalje": the material left the warehouse. Managers, or the requester
  // of the request confirming the pickup.
  @Post(':id/issue')
  @StockRoles('REQUESTER')
  @HttpCode(200)
  issue(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: IssueStockRequestDto,
    @CurrentUserId() userId: number,
    @CurrentStockRole() role: StockRole,
  ) {
    return this.requests.issue(id, dto, userId, role);
  }

  // Requesters cancel their own PENDING requests; managers any PENDING/APPROVED.
  @Post(':id/cancel')
  @StockRoles('REQUESTER')
  @HttpCode(200)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
    @CurrentStockRole() role: StockRole,
  ) {
    return this.requests.cancel(id, userId, role);
  }
}
