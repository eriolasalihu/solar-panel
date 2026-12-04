import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { StockModule } from '../stock/stock.module';
import { CustomsReleasesService } from './customs-releases.service';
import { CustomsController } from './customs.controller';
import { CustomsService } from './customs.service';
import { CustomsStore } from './customs.store';

// "Stoku doganor": goods in the customs warehouse and their release.
// StockModule gives the role guard (@StockRoles).
@Module({
  imports: [NotificationsModule, StockModule],
  controllers: [CustomsController],
  providers: [CustomsStore, CustomsService, CustomsReleasesService],
  // Transporti reads where a product's pieces are (Doganor is one place).
  exports: [CustomsStore],
})
export class CustomsModule {}
