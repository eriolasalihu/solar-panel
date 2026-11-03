import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  // StockModule: the product photo links in GET /suppliers/:id.
  imports: [StockModule],
  controllers: [SuppliersController],
  providers: [SuppliersService],
})
export class SuppliersModule {}
