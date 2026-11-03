import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ShipmentStatus } from '@prisma/client';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseEnum, parseWholeNumber } from '../../common/query';
import {
  CancelShipmentDto,
  CreateShipmentDto,
  DeliverShipmentDto,
  ReceiveShipmentDto,
  UpdateShipmentDto,
} from './dto/shipment.dto';
import { ShipmentsService } from './shipments.service';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';

// Goods on the way: /stock/shipments
@ApiTags('Stock: shipments')
@Controller('stock/shipments')
export class ShipmentsController {
  constructor(private readonly shipments: ShipmentsService) {}

  /**
   * List shipments
   *
   * Optional filters: /stock/shipments?status=IN_TRANSIT&projectId=12
   */
  @Get()
  @StockRoles('VIEWER')
  findAll(
    @CurrentUserId() userId: number,
    @Query('status') status?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.shipments.findAll(userId, {
      status: parseEnum('status', status, ShipmentStatus),
      projectId: parseWholeNumber('projectId', projectId),
    });
  }

  /**
   * Create a shipment
   *
   * Shipments are the owners' (admins'): they order from abroad and mark
   * the arrival; the stock manager is told at every step.
   */
  @Post()
  @StockRoles('ADMIN')
  create(@Body() dto: CreateShipmentDto, @CurrentUserId() userId: number) {
    return this.shipments.create(dto, userId);
  }

  /**
   * Update a shipment in transit
   *
   * Only while in transit; `lines` replaces all lines.
   */
  @Patch(':id')
  @StockRoles('ADMIN')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.shipments.update(id, dto, userId);
  }

  /**
   * Confirm a shipment arrived on site
   *
   * Straight to a project's site: its manager (or an admin) confirms the
   * arrival. Nothing enters stock. Any stock role may call; the service
   * checks it is the project's manager.
   */
  @Post(':id/deliver')
  @StockRoles('VIEWER')
  @HttpCode(200)
  deliver(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeliverShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.shipments.deliverToSite(id, dto, userId);
  }

  /**
   * Receive a shipment into the depot
   *
   * To the depot: adds every line to stock, less what `toSites` sends on
   * to project sites (each such part becomes a shipment to that site).
   */
  @Post(':id/receive')
  @StockRoles('ADMIN')
  @HttpCode(200)
  receive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReceiveShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.shipments.receive(id, dto, userId);
  }

  /** Cancel a shipment */
  @Post(':id/cancel')
  @StockRoles('ADMIN')
  @HttpCode(200)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.shipments.cancel(id, dto.confirm, userId);
  }
}
