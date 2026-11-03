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
import { CreateWarehouseDto, UpdateWarehouseDto } from './dto/warehouse.dto';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import { WarehousesService } from './warehouses.service';

// Warehouses: /stock/warehouses
@ApiTags('Stock: warehouses')
@Controller('stock/warehouses')
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  /** List warehouses */
  @Get()
  @StockRoles('VIEWER')
  findAll() {
    return this.warehouses.findAll();
  }

  /** Add a warehouse */
  @Post()
  @StockRoles('MANAGER')
  create(@Body() dto: CreateWarehouseDto) {
    return this.warehouses.create(dto);
  }

  /** Update a warehouse */
  @Patch(':id')
  @StockRoles('MANAGER')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWarehouseDto,
  ) {
    return this.warehouses.update(id, dto);
  }

  /**
   * Delete a warehouse
   *
   * 409 while products are kept there.
   */
  @Delete(':id')
  @StockRoles('MANAGER')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.warehouses.remove(id);
  }
}
