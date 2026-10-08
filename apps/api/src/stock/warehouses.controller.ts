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
import { CreateWarehouseDto, UpdateWarehouseDto } from './dto/warehouse.dto';
import { StockRoles } from './stock-roles.decorator';
import { WarehousesService } from './warehouses.service';

// Warehouses: /stock/warehouses
@Controller('stock/warehouses')
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  @Get()
  @StockRoles('VIEWER')
  findAll() {
    return this.warehouses.findAll();
  }

  @Post()
  @StockRoles('MANAGER')
  create(@Body() dto: CreateWarehouseDto) {
    return this.warehouses.create(dto);
  }

  @Patch(':id')
  @StockRoles('MANAGER')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWarehouseDto,
  ) {
    return this.warehouses.update(id, dto);
  }

  // 409 while products are kept there.
  @Delete(':id')
  @StockRoles('MANAGER')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.warehouses.remove(id);
  }
}
