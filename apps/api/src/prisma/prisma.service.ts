import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// One shared database client for the whole app.
// Inject it into any service: constructor(private prisma: PrismaService) {}
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  //aplikacioni niset -> lidhu me DB
  async onModuleInit() {
    await this.$connect();
  }
  //aplikacioni ndalet -> shkeputu
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
