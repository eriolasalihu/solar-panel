import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsModule } from '../projects/projects.module';
import { StockModule } from '../stock/stock.module';
import { OfertatCatalogService } from './ofertat-catalog.service';
import { OfertatExpiryService } from './ofertat-expiry.service';
import { OfertatLimitsService } from './ofertat-limits.service';
import { OfertatOffersService } from './ofertat-offers.service';
import { OfertatRecipesService } from './ofertat-recipes.service';
import { OfertatWorkflowService } from './ofertat-workflow.service';
import { OfertatController } from './ofertat.controller';
import { OfertatGuard } from './ofertat.guard';

// Ofertat (docs/ofertat/OFERTAT-SPEC.md): the new offer and its guard,
// behind OFERTAT_V1. Replaces Kalkulo in the menu when the flag is on.
@Module({
  imports: [
    // The datasheet PDF is kept as a Stoku product document.
    StockModule,
    UploadsModule,
    // Approvals notify the owners; an accepted offer moves its project.
    NotificationsModule,
    ProjectsModule,
    // Uploads land in UPLOADS_DIR/tmp under a random name; the documents
    // service checks the content and moves them to products/{id}/docs/.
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
  controllers: [OfertatController],
  providers: [
    OfertatLimitsService,
    OfertatCatalogService,
    OfertatRecipesService,
    OfertatOffersService,
    OfertatWorkflowService,
    OfertatExpiryService,
    OfertatGuard,
  ],
  exports: [
    OfertatLimitsService,
    OfertatCatalogService,
    OfertatRecipesService,
    // "Pret nga ti" on Sot reads the waiting approvals.
    OfertatWorkflowService,
  ],
})
export class OfertatModule {}
