import { Module } from '@nestjs/common';
import { ProcessModule } from '../process/process.module';
import { WorkController } from './work.controller';
import { WorkService } from './work.service';

@Module({
  imports: [ProcessModule],
  controllers: [WorkController],
  providers: [WorkService],
})
export class WorkModule {}
