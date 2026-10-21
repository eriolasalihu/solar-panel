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
import { ShipmentStatus } from '@prisma/client';
import { CurrentUserId } from '../auth/current-user.decorator';
import { parseEnum } from '../common/query';
import {
  CancelShipmentDto,
  CreateShipmentDto,
  ReceiveShipmentDto,
  UpdateShipmentDto,
} from './dto/shipment.dto';
import { ShipmentsService } from './shipments.service';
import { StockRoles } from './stock-roles.decorator';

// Goods on the way: /stock/shipments
@Controller('stock/shipments')
export class ShipmentsController {
  constructor(private readonly shipments: ShipmentsService) {}

  // Optional filter: /stock/shipments?status=IN_TRANSIT
  @Get()
  @StockRoles('VIEWER')
  findAll(@Query('status') status?: string) {
    return this.shipments.findAll(parseEnum('status', status, ShipmentStatus));
  }

  // Shipments are the owners' (admins'): they order from abroad and mark
  // the arrival; the stock manager is told at every step.
  @Post()
  @StockRoles('ADMIN')
  create(@Body() dto: CreateShipmentDto, @CurrentUserId() userId: number) {
    return this.shipments.create(dto, userId);
  }

  // Only while in transit; `lines` replaces all lines.
  @Patch(':id')
  @StockRoles('ADMIN')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.shipments.update(id, dto, userId);
  }

  // Adds every line to stock.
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
