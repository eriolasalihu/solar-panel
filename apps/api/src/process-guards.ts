import { Logger } from '@nestjs/common';

const logger = new Logger('Process');
let registered = false;

/**
 * Last-resort handlers for errors nothing else caught.
 *
 * - unhandledRejection: a background promise failed (a notification, a
 *   reminder). Log it and keep serving: one stray failure must not take the
 *   whole API down.
 * - uncaughtException: a throw escaped everything, so the process may be in
 *   a broken state. Log it and exit; Render starts a clean one.
 */
export function registerProcessGuards() {
  if (registered) return;
  registered = true;

  process.on('unhandledRejection', (reason) => {
    logger.error(
      reason instanceof Error ? reason.stack : String(reason),
      'Unhandled promise rejection (continuing)',
    );
  });

  process.on('uncaughtException', (error) => {
    logger.fatal(error.stack, 'Uncaught exception (exiting)');
    process.exitCode = 1;
    // A moment for the log line to be written, then out.
    setTimeout(() => process.exit(1), 500);
  });
}
