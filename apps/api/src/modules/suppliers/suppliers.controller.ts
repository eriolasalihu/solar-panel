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
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import { SuppliersService } from './suppliers.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';

// Every route in this class starts with /suppliers. Anyone with stock
// access reads; adding, changing and deleting is for stock managers.
@ApiTags('Suppliers')
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  /**
   * Add a supplier
   *
   * POST /suppliers        body: { "name": "...", ... }
   */
  @Post()
  @StockRoles('MANAGER')
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliersService.create(dto);
  }

  /**
   * List suppliers
   *
   * GET /suppliers
   */
  @Get()
  @StockRoles('VIEWER')
  findAll() {
    return this.suppliersService.findAll();
  }

  /**
   * Get a supplier
   *
   * GET /suppliers/1       ParseIntPipe turns "1" (text from the URL) into 1 (number)
   */
  @Get(':id')
  @StockRoles('VIEWER')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.suppliersService.findOne(id);
  }

  /**
   * Update a supplier
   *
   * PATCH /suppliers/1     body: only the fields you want to change
   */
  @Patch(':id')
  @StockRoles('MANAGER')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.suppliersService.update(id, dto);
  }

  /**
   * Delete a supplier
   *
   * DELETE /suppliers/1
   */
  @Delete(':id')
  @StockRoles('MANAGER')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.suppliersService.remove(id);
  }
}
