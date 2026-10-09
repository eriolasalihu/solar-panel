import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';
import { undoMiddleware } from './undo/undo.middleware';

// The company works on Kosovo time. Week boundaries, "today", due dates and
// letter dates are all computed in this zone, whatever the server's own zone
// is (cloud servers usually run on UTC). The database still stores UTC.
process.env.TZ = 'Europe/Belgrade';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // CORS: in production the browser loads the app from its own host and calls
  // this API on a different origin, so the frontend's URL has to be allowed
  // explicitly. FRONTEND_URL carries it in deployment — comma-separated when
  // several environments share one API. The localhost entries keep
  // `npm run dev` (5173) and `npm run preview` (4173) working unchanged.
  const allowedOrigins = [
    ...(config.get<string>('FRONTEND_URL') ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    'http://localhost:5173',
    'http://localhost:4173',
  ];
  app.enableCors({ origin: allowedOrigins, credentials: true });

  // Undo ("Zhbëj"): every data-changing request becomes one undoable action.
  app.use(undoMiddleware);

  // Runs the class-validator rules in every DTO.
  // whitelist: strips fields not declared in the DTO
  // forbidNonWhitelisted: rejects the request if unknown fields are sent
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );

  // Turns database conflicts (duplicate, missing, still linked) into 409/404.
  app.useGlobalFilters(
    new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  // 0.0.0.0, not the default loopback: a container host (Render) routes
  // traffic in from outside and cannot reach a process bound to localhost.
  await app.listen(config.getOrThrow<number>('PORT'), '0.0.0.0');
}
bootstrap();
