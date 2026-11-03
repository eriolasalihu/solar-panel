import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProcessModule } from '../process/process.module';
import { WorkController } from './work.controller';
import { WorkService } from './work.service';

@Module({
  imports: [ProcessModule, NotificationsModule],
  controllers: [WorkController],
  providers: [WorkService],
})
export class WorkModule {}
