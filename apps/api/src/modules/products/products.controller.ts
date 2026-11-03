import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ProductCategory } from '@prisma/client';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';
import { parseEnum, parseWholeNumber } from '../../common/query';

// Every route here starts with /products
@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * Add a product
   *
   * Creating and editing products is for stock managers and admins.
   */
  @Post()
  @StockRoles('MANAGER')
  create(@Body() dto: CreateProductDto, @CurrentUserId() userId: number) {
    return this.productsService.create(dto, userId);
  }

  /**
   * List products
   *
   * Optional filters: /products?category=PANEL&supplierId=2&maxStock=10
   */
  @Get()
  findAll(
    @Query('category') category?: string,
    @Query('supplierId') supplierId?: string,
    @Query('maxStock') maxStock?: string,
  ) {
    return this.productsService.findAll({
      category: parseEnum('category', category, ProductCategory),
      supplierId: parseWholeNumber('supplierId', supplierId),
      maxStock: parseWholeNumber('maxStock', maxStock),
    });
  }

  /** Get a product */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findOne(id);
  }

  /**
   * Update a product
   *
   * stockQuantity can't be changed here (see ProductsService.update).
   */
  @Patch(':id')
  @StockRoles('MANAGER')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  /**
   * Archive a product
   *
   * Archive (no longer sold or stocked; history kept) or bring it back.
   */
  @Post(':id/archive')
  @StockRoles('MANAGER')
  @HttpCode(200)
  archive(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.setArchived(id, true);
  }

  /** Restore an archived product */
  @Post(':id/restore')
  @StockRoles('MANAGER')
  @HttpCode(200)
  restore(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.setArchived(id, false);
  }

  /**
   * Delete a product
   *
   * Only a product with no history (movements, requests, shipments, quotes).
   */
  @Delete(':id')
  @StockRoles('MANAGER')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.remove(id);
  }
}
