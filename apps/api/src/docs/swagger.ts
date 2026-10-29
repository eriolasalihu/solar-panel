import { INestApplication, Type } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import {
  OperationObject,
  PathItemObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { getMetadataStorage } from 'class-validator';
import { IS_PUBLIC_KEY } from '../middlewares/auth/public.decorator';
import { STOCK_ROLE_KEY } from '../middlewares/auth/stock-roles.guard';
import { LoginThrottlerGuard } from '../middlewares/security/login-throttler.guard';

// Builds the OpenAPI document behind /docs. Nothing in it is written by hand
// per route: the Swagger plugin (nest-cli.json) reads each controller, its
// /** comments */ and the DTOs (types and class-validator rules) at build
// time. What the plugin can't know is added here from the same metadata the
// app runs on (@Public, @StockRoles, @IsEnum), so the page can't drift from
// the code.

const BEARER = 'bearer';
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

export function buildSwaggerDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('ACSOLAR API')
    .setDescription(
      [
        'Every route of the ACSOLAR app (projects, stock, field work, ...).',
        '',
        '**Calling a route from here:** `POST /auth/login` with your email and',
        'password, copy `accessToken` from the answer, press **Authorize** and',
        'paste it. Routes marked with a lock need it; the others are public.',
        '',
        '**Errors** all have the same shape: `statusCode`, `message` (a text,',
        'or a list of texts when several fields are wrong) and `error`.',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    // Every route needs the token (AuthGuard), except the @Public ones.
    .addSecurityRequirements(BEARER)
    .build();

  const document = SwaggerModule.createDocument(app, config);
  const routes = collectRoutes(app);
  addEnumValues(document, routes);
  addErrorResponses(document);
  splitSummaries(document);
  describeAccess(document, routes);
  return document;
}

// ---------- What the app knows about each route ----------

type Dto = Type<unknown>;

type RouteInfo = {
  isPublic: boolean;
  /** Lowest stock role that may call it (@StockRoles), if any. */
  stockRole?: string;
  loginThrottled: boolean;
  paramTypes: unknown[];
};

/** Every controller handler, keyed by Swagger's operationId (Class_method). */
function collectRoutes(app: INestApplication) {
  const routes = new Map<string, RouteInfo>();
  for (const module of app.get(ModulesContainer).values()) {
    for (const { metatype } of module.controllers.values()) {
      const proto = metatype.prototype;
      for (const method of Object.getOwnPropertyNames(proto)) {
        const handler = proto[method];
        if (method === 'constructor' || typeof handler !== 'function') continue;
        const guards: unknown[] =
          Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
        routes.set(`${metatype.name}_${method}`, {
          isPublic:
            Reflect.getMetadata(IS_PUBLIC_KEY, handler) === true ||
            Reflect.getMetadata(IS_PUBLIC_KEY, metatype) === true,
          stockRole: Reflect.getMetadata(STOCK_ROLE_KEY, handler),
          loginThrottled: guards.includes(LoginThrottlerGuard),
          paramTypes:
            Reflect.getMetadata('design:paramtypes', proto, method) ?? [],
        });
      }
    }
  }
  return routes;
}

function* operations(document: OpenAPIObject) {
  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of HTTP_METHODS) {
      const operation = (item as PathItemObject)[method];
      if (operation) yield { path, operation };
    }
  }
}

// ---------- Enums ----------

// The plugin can't see the values of a Prisma enum (PartnerType, StockUnit,
// ...): to TypeScript it is only a type, so the field shows as "object".
// The DTO's @IsEnum(X) rule has the real list, so take the values from there.
// The DTOs are every class with validation rules plus every class a
// controller takes (an UpdateXDto = PartialType(CreateXDto) only inherits its
// rules, so it is found through the controller).
function addEnumValues(
  document: OpenAPIObject,
  routes: Map<string, RouteInfo>,
) {
  const storage = getMetadataStorage();
  const dtos = new Set<Dto>(
    (
      storage as unknown as { validationMetadatas: Map<Dto, unknown> }
    ).validationMetadatas.keys(),
  );
  for (const route of routes.values()) {
    for (const p of route.paramTypes)
      if (typeof p === 'function') dtos.add(p as Dto);
  }

  const schemas = document.components?.schemas ?? {};
  for (const dto of dtos) {
    const schema = schemas[dto.name] as SchemaObject | undefined;
    if (!schema?.properties) continue;
    const rules = storage.getTargetValidationMetadatas(dto, '', true, false);
    for (const rule of rules) {
      if (rule.name !== 'isEnum') continue;
      const values = Object.values(rule.constraints?.[0] ?? {});
      const field = schema.properties[rule.propertyName] as SchemaObject;
      if (!field || values.length === 0) continue;
      const enumSchema: SchemaObject = { type: 'string', enum: values };
      if (rule.each && field.type === 'array') field.items = enumSchema;
      else Object.assign(field, enumSchema);
    }
  }
}

// ---------- Errors ----------

// The shape of every error Nest returns (HttpException), defined once and
// referenced by each route's error responses.
const ERROR_SCHEMA: SchemaObject = {
  type: 'object',
  required: ['statusCode', 'message'],
  properties: {
    statusCode: { type: 'integer', example: 400 },
    message: {
      oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
      example: 'Përdoruesi nuk u gjet',
    },
    error: { type: 'string', example: 'Bad Request' },
  },
};

const ERRORS = {
  BadRequest: '400: a field is missing or wrong (see `message`)',
  Unauthorized: '401: no token, or it has expired: log in again',
  Forbidden: '403: logged in, but not allowed (role, or inactive account)',
  NotFound: '404: nothing with this id',
  TooManyRequests: '429: too many login attempts; wait a minute',
} as const;

function addErrorResponses(document: OpenAPIObject) {
  const components = (document.components ??= {});
  (components.schemas ??= {}).ErrorResponse = ERROR_SCHEMA;
  components.responses ??= {};
  for (const [name, description] of Object.entries(ERRORS)) {
    components.responses[name] = {
      description,
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/ErrorResponse' },
        },
      },
    };
  }
}

const ref = (name: keyof typeof ERRORS) => ({
  $ref: `#/components/responses/${name}`,
});

// ---------- Who may call each route ----------

function describeAccess(
  document: OpenAPIObject,
  routes: Map<string, RouteInfo>,
) {
  for (const { path, operation } of operations(document)) {
    const route = routes.get(operation.operationId ?? '');
    const responses = operation.responses;
    const hasInput =
      operation.requestBody !== undefined ||
      (operation.parameters?.length ?? 0) > 0;
    if (hasInput) responses['400'] ??= ref('BadRequest');
    if (path.includes('{')) responses['404'] ??= ref('NotFound');

    if (route?.isPublic) {
      // No lock in the page: anyone may call it.
      operation.security = [];
      if (route.loginThrottled) responses['429'] ??= ref('TooManyRequests');
      continue;
    }
    responses['401'] ??= ref('Unauthorized');
    responses['403'] ??= ref('Forbidden');
    if (route?.stockRole) {
      appendDescription(
        operation,
        `**Stock role:** ${route.stockRole} or higher.`,
      );
    }
  }
}

// ---------- Summaries ----------

// The plugin puts a route's /** comment */ in its description. Each comment
// starts with a one-line summary ("Receive a shipment into the depot"),
// then a blank line and the details. The summary is the line shown next to
// the route in the list; the details are shown when the route is opened.
function splitSummaries(document: OpenAPIObject) {
  for (const { operation } of operations(document)) {
    const text = operation.description?.trim();
    if (!text || operation.summary) continue;
    const [summary, ...details] = text.split(/\n\s*\n/);
    operation.summary = summary.replace(/\s+/g, ' ');
    operation.description = details.join('\n\n') || undefined;
  }
}

function appendDescription(operation: OperationObject, line: string) {
  operation.description = [operation.description, line]
    .filter(Boolean)
    .join('\n\n');
}
