import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// @Global() means other modules can use PrismaService without importing PrismaModule.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
