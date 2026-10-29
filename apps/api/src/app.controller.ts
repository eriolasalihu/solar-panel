import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { getReleaseInfo } from './common/release-info';
import { PrismaService } from './database/prisma.service';
import { Public } from './middlewares/auth/public.decorator';

const release = getReleaseInfo();

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Is the API up
   *
   * The web app's "API online" pill calls it before anyone logs in.
   */
  @Public()
  @Get()
  getHello(): string {
    return 'Hello World!';
  }

  /**
   * Is the API working, and which version
   *
   * Render's health check: 200 when the database answers, 503 when it
   * doesn't (Render then keeps the previous version serving). Also says
   * which version and commit are running.
   */
  @Public()
  @Get('health')
  async health() {
    const status = {
      version: release.version,
      commit: release.commit,
      uptimeSeconds: Math.round(process.uptime()),
    };
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        ...status,
        status: 'error',
        database: 'unreachable',
      });
    }
    return { ...status, status: 'ok', database: 'ok' };
  }
}
