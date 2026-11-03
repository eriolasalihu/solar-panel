import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule } from '@nestjs/swagger';
import { basicAuth } from '../middlewares/security/basic-auth';
import { buildSwaggerDocument } from './swagger';

export const DOCS_PATH = 'docs';

/**
 * Serves the API docs: the page at /docs and the raw OpenAPI file at
 * /docs-json (for Postman, Insomnia or a client generator).
 *
 * - On in development; off in production unless SWAGGER_ENABLED=true.
 * - With SWAGGER_USER and SWAGGER_PASSWORD set, the browser asks for them
 *   first. Production refuses to start without them (env.validation.ts):
 *   the full list of routes should never be public.
 */
export function setupSwagger(app: INestApplication) {
  const config = app.get(ConfigService);
  if (!config.get<boolean>('SWAGGER_ENABLED')) return;

  const user = config.get<string>('SWAGGER_USER');
  const password = config.get<string>('SWAGGER_PASSWORD');
  if (user && password) {
    app.use(
      [`/${DOCS_PATH}`, `/${DOCS_PATH}-json`],
      basicAuth(user, password, 'ACSOLAR API docs'),
    );
  }

  SwaggerModule.setup(DOCS_PATH, app, buildSwaggerDocument(app), {
    customSiteTitle: 'ACSOLAR API',
    swaggerOptions: {
      // Keeps the token after a page reload.
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
      docExpansion: 'none',
      filter: true,
      displayRequestDuration: true,
    },
  });

  new Logger('Swagger').log(
    `API docs on /${DOCS_PATH}${user ? ' (password protected)' : ''}`,
  );
}
