import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { UndoController } from './undo.controller';
import { UndoInterceptor } from './undo.interceptor';
import { UndoRows } from './undo-rows';
import { UndoService } from './undo.service';

@Module({
  imports: [UploadsModule],
  controllers: [UndoController],
  providers: [
    UndoService,
    UndoRows,
    { provide: APP_INTERCEPTOR, useClass: UndoInterceptor },
  ],
  exports: [UndoRows],
})
export class UndoModule {}
