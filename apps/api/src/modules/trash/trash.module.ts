import { Module } from '@nestjs/common';
import { UndoModule } from '../undo/undo.module';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { TrashController } from './trash.controller';
import { TrashService } from './trash.service';

@Module({
  imports: [UndoModule, UploadsModule],
  controllers: [TrashController],
  providers: [TrashService],
})
export class TrashModule {}
