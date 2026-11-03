import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { registerProcessGuards } from './process-guards';
import { registerShutdown } from './shutdown';

// The company works on Kosovo time. Week boundaries, "today", due dates and
// letter dates are all computed in this zone, whatever the server's own zone
// is (cloud servers usually run on UTC). The database still stores UTC.
process.env.TZ = 'Europe/Belgrade';

async function bootstrap() {
  registerProcessGuards();

  // bufferLogs: start-up lines wait until pino is in place (configureApp).
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  configureApp(app);
  registerShutdown(app);

  // 0.0.0.0, not the default loopback: a container host (Render) routes
  // traffic in from outside and cannot reach a process bound to localhost.
  const config = app.get(ConfigService);
  await app.listen(config.getOrThrow<number>('PORT'), '0.0.0.0');
}
bootstrap();
