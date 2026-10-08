import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';

// The company works on Kosovo time. Week boundaries, "today", due dates and
// letter dates are all computed in this zone, whatever the server's own zone
// is (cloud servers usually run on UTC). The database still stores UTC.
process.env.TZ = 'Europe/Belgrade';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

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

  await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'));
}
bootstrap();
