import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import {
  MAX_FILE_BYTES,
  MAX_REPORT_PHOTOS,
} from '../../integrations/storage/project-files.storage';
import { OfertatModule } from '../ofertat/ofertat.module';
import { ProjectsModule } from '../projects/projects.module';
import { StockModule } from '../stock/stock.module';
import { CalculationsService } from './calculations.service';
import { EngineerNotesService } from './engineer-notes.service';
import { EngineerStockService } from './engineer-stock.service';
import { EngineerController } from './engineer.controller';
import { EngineerService } from './engineer.service';

@Module({
  imports: [
    ProjectsModule,
    // "Pret nga ti" lists the offers waiting for an owner's decision.
    OfertatModule,
    StockModule,
    // Same uploads folder and limits as the Projects workspace, plus one
    // voice message per report.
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
          fileSize: MAX_FILE_BYTES,
          files: MAX_REPORT_PHOTOS + 1,
          fields: 10,
          fieldSize: 64 * 1024,
        },
      }),
    }),
  ],
  controllers: [EngineerController],
  providers: [
    EngineerService,
    EngineerStockService,
    CalculationsService,
    EngineerNotesService,
  ],
})
export class EngineerModule {}
