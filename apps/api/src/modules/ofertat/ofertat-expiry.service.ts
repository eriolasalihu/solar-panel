import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ofertatEnabled } from './ofertat-flag';
import { OfertatWorkflowService } from './ofertat-workflow.service';

const EVERY_MS = 60 * 60_000;
const FIRST_RUN_MS = 60_000;

/**
 * The daily expiry of offers (7.5): an offer past its end date without an
 * answer becomes E_SKADUAR. Runs every hour while the API is awake (Render
 * sleeps; the first run comes a minute after waking), so a missed midnight
 * is caught on the next run. The work is idempotent and per offer locked.
 */
@Injectable()
export class OfertatExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OfertatExpiryService.name);
  private timer: NodeJS.Timeout | null = null;
  private first: NodeJS.Timeout | null = null;
  private running = false;

  constructor(private readonly workflow: OfertatWorkflowService) {}

  onModuleInit() {
    if (
      process.env.OFERTAT_EXPIRY === 'off' ||
      process.env.NODE_ENV === 'test'
    ) {
      return;
    }
    this.first = setTimeout(() => void this.tick(), FIRST_RUN_MS);
    this.timer = setInterval(() => void this.tick(), EVERY_MS);
    this.first.unref();
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running || !ofertatEnabled()) return;
    this.running = true;
    try {
      const n = await this.workflow.expire(new Date());
      if (n) this.logger.log(`Ofertat: ${n} oferta skaduan.`);
    } catch (error) {
      this.logger.error(
        `Skadimi i ofertave dështoi: ${(error as Error).message}`,
      );
    } finally {
      this.running = false;
    }
  }
}
