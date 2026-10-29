import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { setupSwagger } from './docs/setupSwagger';
import { PrismaExceptionFilter } from './middlewares/errors/prisma-exception.filter';
import { applyHttpSecurity } from './middlewares/security/http-security';
import { undoMiddleware } from './modules/undo/undo.middleware';

/**
 * Everything around the controllers: logging, security, CORS, validation,
 * error handling, docs. Shared by main.ts and the integration tests, so the
 * tests run the API exactly as it runs on Render.
 */
export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);

  // Every log line, Nest's own included, goes through pino (logger.config.ts).
  app.useLogger(app.get(Logger));

  applyHttpSecurity(app, {
    production: config.get('NODE_ENV') === 'production',
    rateLimitMax: config.getOrThrow<number>('RATE_LIMIT_MAX'),
  });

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
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
  });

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

  // API documentation at /docs (see docs/setupSwagger.ts).
  setupSwagger(app);
}
