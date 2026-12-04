import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { transportiEnabled } from './transporti-flag';
import { TransportiFollowService } from './transporti-follow.service';

/** How often the watch looks (the 16:00 and two-hour rules need no more). */
const EVERY_MS = 5 * 60 * 1000;
/** A page opened catches up at most this often. */
const CATCH_UP_MS = 60 * 1000;

// Blueprint §4 step 3 and §6: no «Gati për pranim» by 16:00 the day before
// → the trip is held and Besi is told; not delivered two hours after the
// window → Besi is told. No scheduler in the app: a timer, like Undo's.
@Injectable()
export class TransportiWatchService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TransportiWatchService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly follow: TransportiFollowService) {}

  onModuleInit() {
    // Tests drive the checks themselves.
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.run(), EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private last = 0;
  private running: Promise<void> | null = null;

  /**
   * The timer stops while a free server sleeps: whoever opens the board,
   * «Sot» or the app catches the checks up first (at most once a minute).
   */
  async catchUp() {
    if (process.env.NODE_ENV === 'test') return;
    if (this.running) return this.running;
    if (Date.now() - this.last < CATCH_UP_MS) return;
    this.last = Date.now();
    this.running = this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  async run(now = new Date()) {
    if (!transportiEnabled()) return;
    try {
      await this.follow.holdUnready(now);
      await this.follow.flagLate(now);
    } catch (error) {
      this.logger.warn(
        `Transporti watch: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
