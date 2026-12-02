import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { DamageController } from './damage.controller';
import { ProductDocumentsController } from './product-documents.controller';
import { ProductDocumentsService } from './product-documents.service';
import { DamageService } from './damage.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import {
  MAX_PRODUCT_IMAGE_BYTES,
  ProductImagesService,
} from './product-images.service';
import { ShipmentsController } from './shipments.controller';
import { ShipmentsService } from './shipments.service';
import { StockImportService } from './stock-import.service';
import { StockLedgerService } from './stock-ledger.service';
import { StockRequestsController } from './stock-requests.controller';
import { StockRequestsService } from './stock-requests.service';
import { StockRolesGuard } from '../../middlewares/auth/stock-roles.guard';
import { StockWeekReportService } from './stock-week-report.service';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { WarehousesController } from './warehouses.controller';
import { WarehousesService } from './warehouses.service';

@Module({
  imports: [
    NotificationsModule,
    UploadsModule,
    // Product photos: UPLOADS_DIR/tmp first (random name), then the content
    // check moves the file into products/{id}/ (ProductImagesService).
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        storage: diskStorage({
          destination: join(
            resolve(config.get<string>('UPLOADS_DIR') || './uploads'),
            'tmp',
          ),
          filename: (_req, _file, cb) => cb(null, randomUUID()),
        }),
        limits: {
          fileSize: MAX_PRODUCT_IMAGE_BYTES,
          files: 1,
          fields: 5,
          fieldSize: 64 * 1024,
        },
      }),
    }),
  ],
  controllers: [
    StockController,
    StockRequestsController,
    ShipmentsController,
    WarehousesController,
    DamageController,
    ProductDocumentsController,
  ],
  providers: [
    StockService,
    ProductDocumentsService,
    StockLedgerService,
    StockRequestsService,
    ShipmentsService,
    WarehousesService,
    StockImportService,
    StockRolesGuard,
    ProductImagesService,
    DamageService,
    StockWeekReportService,
  ],
  // The ledger and the role guard are also used by /products; the stock
  // numbers and the request flow by the engineer workspace (/engineer);
  // the product photo links by both.
  exports: [
    // Ofertat keeps a panel's or inverter's datasheet as a product document.
    ProductDocumentsService,
    ProductImagesService,
    StockLedgerService,
    StockRolesGuard,
    StockService,
    StockRequestsService,
    DamageService,
    StockWeekReportService,
  ],
})
export class StockModule {}
