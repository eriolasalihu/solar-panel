import { Global, Module } from '@nestjs/common';
import { PrismaService, withUndoTagging } from './prisma.service';

// @Global() means other modules can use PrismaService without importing PrismaModule.
// Every service gets the client with undo tagging on (see prisma.service.ts);
// it is still a PrismaService underneath, with the same methods.
@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useFactory: () =>
        withUndoTagging(new PrismaService()) as unknown as PrismaService,
    },
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
