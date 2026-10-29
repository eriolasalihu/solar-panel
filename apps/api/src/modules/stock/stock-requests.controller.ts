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
import { ApiTags } from '@nestjs/swagger';
import { StockRequestStatus, StockRole } from '@prisma/client';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseEnum, parseWholeNumber } from '../../common/query';
import {
  CreateStockRequestDto,
  IssueStockRequestDto,
  RejectStockRequestDto,
} from './dto/stock-request.dto';
import {
  CurrentStockRole,
  StockRoles,
} from '../../middlewares/auth/stock-roles.decorator';
import { StockRequestsService } from './stock-requests.service';

// Requests for material: /stock/requests
@ApiTags('Stock: requests')
@Controller('stock/requests')
export class StockRequestsController {
  constructor(private readonly requests: StockRequestsService) {}

  /**
   * List material requests
   *
   * Optional filters: /stock/requests?status=PENDING&projectId=3
   */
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

  /** Request material */
  @Post()
  @StockRoles('REQUESTER')
  create(@Body() dto: CreateStockRequestDto, @CurrentUserId() userId: number) {
    return this.requests.create(dto, userId);
  }

  /**
   * Approve a material request
   *
   * Reserves the quantity (409 if not enough free stock).
   */
  @Post(':id/approve')
  @StockRoles('MANAGER')
  @HttpCode(200)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.requests.approve(id, userId);
  }

  /** Reject a material request */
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

  /**
   * Issue requested material
   *
   * "Dalje": the material left the warehouse. Managers, or the requester
   * of the request confirming the pickup.
   */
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

  /**
   * Cancel a material request
   *
   * Requesters cancel their own PENDING requests; managers any PENDING/APPROVED.
   */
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
