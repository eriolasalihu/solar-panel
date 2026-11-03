import { INestApplication, Logger } from '@nestjs/common';

const DEADLINE_MS = 25_000;

/**
 * A clean stop when Render replaces the server (every deploy) or stops it:
 * no new requests, the ones running finish, the database connection is
 * closed (PrismaService.onModuleDestroy). Render waits 30 seconds before
 * killing the process, so after 25 we stop waiting (an open live-updates
 * stream would otherwise keep us up until then).
 */
export function registerShutdown(app: INestApplication) {
  const logger = new Logger('Shutdown');
  let stopping = false;

  const stop = (signal: NodeJS.Signals) => {
    if (stopping) return;
    stopping = true;
    logger.log(`${signal}: stopping`);
    const deadline = setTimeout(() => {
      logger.error('Requests still open after 25s; stopping anyway');
      process.exit(1);
    }, DEADLINE_MS);
    app
      .close()
      .then(() => {
        clearTimeout(deadline);
        logger.log('Stopped cleanly');
        process.exit(0);
      })
      .catch((err: Error) => {
        clearTimeout(deadline);
        logger.error(err.stack, 'Stopping failed');
        process.exit(1);
      });
  };

  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
