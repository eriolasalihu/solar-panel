import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CustomsModule } from '../customs/customs.module';
import { StockModule } from '../stock/stock.module';
import { TransportiBoardService } from './transporti-board.service';
import { TransportiPlacesService } from './transporti-places.service';
import { TransportiFollowService } from './transporti-follow.service';
import { TransportiWatchService } from './transporti-watch.service';
import {
  TransportiController,
  TransportiPhotoContentController,
} from './transporti.controller';
import { TransportiGuard } from './transporti.guard';
import { TransportiPhotosService } from './transporti-photos.service';
import { TransportiService } from './transporti.service';

// Transporti (docs/transporti): material moving inside Kosovo, behind
// TRANSPORTI_V1. The project's tab, Besi's board and vehicles, the request
// and the plan, the two phone screens with photos and signatures, returns,
// closing and claims; the stock moves through Stoku's ledger.
@Module({
  imports: [
    StockModule,
    CustomsModule,
    NotificationsModule,
    UploadsModule,
    // A trip photo goes to UPLOADS_DIR/tmp under a random name first; the
    // photos service checks the content and moves it to transport/{id}.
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
      }),
    }),
  ],
  // The photo content route first: "foto/…" before the guarded ":id".
  controllers: [TransportiPhotoContentController, TransportiController],
  providers: [
    TransportiService,
    TransportiBoardService,
    TransportiPhotosService,
    TransportiFollowService,
    TransportiPlacesService,
    TransportiWatchService,
    TransportiGuard,
  ],
})
export class TransportiModule {}
