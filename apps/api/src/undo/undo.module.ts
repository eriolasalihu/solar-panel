import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { UploadsModule } from '../uploads/uploads.module';
import { UndoController } from './undo.controller';
import { UndoInterceptor } from './undo.interceptor';
import { UndoService } from './undo.service';

@Module({
  imports: [UploadsModule],
  controllers: [UndoController],
  providers: [
    UndoService,
    { provide: APP_INTERCEPTOR, useClass: UndoInterceptor },
  ],
})
export class UndoModule {}
