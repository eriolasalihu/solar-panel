import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { LeadsController } from './leads.controller';
import { LeadsService } from './leads.service';

@Module({
  imports: [ProjectsModule], // convert creates the project the same way
  controllers: [LeadsController],
  providers: [LeadsService],
})
export class LeadsModule {}
