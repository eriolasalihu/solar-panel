# ACSOLAR API

NestJS + Prisma + PostgreSQL. The web app (apps/web) talks to it over HTTP.

## Where things live

```
apps/api/
├── prisma/
│   ├── schema/          the database, one .prisma file per area
│   │                    (schema.prisma has the connection; stock.prisma,
│   │                    projects.prisma, field.prisma, ...)
│   ├── migrations/      every change to the database, in order (SQL)
│   └── seeds/           demo and starting data (+ demo-assets/ photos)
├── scripts/             one-off tools: backup-db.sh, undo-triggers.sql
├── prisma.config.ts     tells Prisma where the schema and migrations are
└── src/
    ├── main.ts          starts the server
    ├── app.module.ts    puts all the modules together
    ├── config/          checks the environment variables (.env) at start-up
    ├── database/        PrismaService: the one connection to the database
    ├── common/          small helpers used everywhere (dates, phases, roles)
    ├── types/           shared TypeScript types (the logged-in user)
    ├── middlewares/     what runs around every request, before/after the
    │   │                controller
    │   ├── auth/        who you are (AuthGuard) and what you may do
    │   │                (@StockRoles, @Public, @CurrentUserId, ...)
    │   ├── security/    login attempt limits
    │   ├── errors/      turns database errors into clear messages
    │   └── upload/      file upload errors and clean-up
    ├── integrations/    talking to services outside the app
    │   ├── mail/        sending email (SMTP)
    │   └── storage/     uploaded files: local disk or Cloudflare R2
    └── modules/         the features, one folder each
        ├── leads/       leads.controller.ts  routes (GET /leads, ...)
        │                leads.service.ts     the logic + database calls
        │                leads.module.ts      wires the two together
        │                dto/                 what a request may send
        ├── projects/  stock/  field/  users/  ...
```

Rules of thumb:

- **A new feature** gets its own folder in `src/modules/` with a module,
  controller, service and `dto/`, and is added to `app.module.ts`.
- **Code only one feature uses** stays in that feature's folder.
- **Code several features use** goes up: a helper to `common/`, a guard or
  decorator to `middlewares/`, an outside service to `integrations/`.

## Database

The schema is the `prisma/schema/` folder. Prisma reads all its files as
one schema, so a model in `stock.prisma` can point at one in
`projects.prisma`.

To change the database:

1. Back up: `npm run db:backup`.
2. Edit the `.prisma` file for that area.
3. Write the migration from the difference with the local database:
   ```bash
   npx prisma migrate diff --from-schema-datasource prisma/schema \
     --to-schema-datamodel prisma/schema --script \
     > prisma/migrations/<yyyymmddhhmmss>_<what-changed>/migration.sql
   ```
4. Apply it locally with `npx prisma db push`, then `npx prisma generate`.

Never run `prisma migrate dev` or `migrate reset` against the local
database: they use a shadow database and can wipe it. Production (Render)
applies new migrations itself with `prisma migrate deploy`.

## Running it

```bash
npm run start:dev         # API on http://localhost:3001, restarts on save
npm run type-check        # TypeScript (strictNullChecks on)
npm run lint:check        # eslint + prettier, without changing files
npm run test              # unit tests (src/**/*.spec.ts)
npm run test:integration  # the API against a real, throwaway PostgreSQL
npm run build             # compiles to dist/, then checks dist/
```

## Tests

- **Unit tests** (`src/**/*.spec.ts`, next to the code): one function or
  rule, no database. Fast; run them while working.
- **Integration tests** (`test/integration/*.int-spec.ts`): the whole API,
  configured like on Render (`configureApp`), over HTTP, on a real database:
  guards, validation, transactions and row locks all run for real. Use them
  for anything that moves stock or money, and for "two people press the
  button at once".

`npm run test:integration` creates a database `acsolar_it_<number>` on your
local PostgreSQL, applies every migration, **checks the migrations build
exactly `prisma/schema/`**, runs the tests and drops it. Your own database is
never touched: the tests refuse to start unless the database name says
"test", and in tests the API never reads `.env`.

## CI

`.github/workflows/ci.yml` runs on every push to `main` and every pull
request: type check, lint, unit tests, integration tests on a fresh
PostgreSQL, build, and the same for the web app. Render deploys `main`, so
merge only when it is green.

## Logs, health, shutdown

- **Logs** are JSON lines (pino): searchable on Render by `reqId`, `userId`,
  `statusCode`. Passwords, PINs and tokens are never written. Locally they
  are printed readably. `LOG_LEVEL` changes how much is written.
- **X-Request-Id**: every response has one, and every log line of that
  request carries it. Ask for it when someone reports an error.
- **GET /health**: 200 with the version and commit when the database
  answers, 503 when not. Render's health check uses it.
- **Shutdown**: on a deploy, running requests finish and the database
  connection closes before the old server stops.
- **Security**: standard security headers (helmet), gzip, and a request
  limit per address in production (`RATE_LIMIT_MAX`).

## API documentation (Swagger)

With the API running, open http://localhost:3001/docs: every route,
grouped by module, with a one-line summary, what it takes and returns, who
may call it and the errors it can give. `/docs-json` is the same as an
OpenAPI file (for Postman or Insomnia: Import -> Link).

To call a route from the page: `POST /auth/login` -> copy `accessToken` ->
**Authorize** -> paste it. Routes without a lock are public.

**Nothing is written by hand per route.** The Swagger plugin (nest-cli.json)
reads the controllers, their comments and the DTOs at build time;
`src/docs/swagger.ts` adds what the plugin can't know from the metadata the
app itself runs on (`@Public`, `@StockRoles`, `@IsEnum`, the error shape).
So the page can't drift from the code. For a new route:

```ts
/**
 * Receive a shipment into the depot      <- summary, shown in the list
 *
 * Adds every line to stock, less what      <- details, shown when opened
 * `toSites` sends on to project sites.
 */
@Post(':id/receive')
```

- A new controller needs `@ApiTags('Name')`.
- The comment must sit right above the decorators, with no `//` comment
  above it: the plugin then skips it.
- A `/** comment */` above a DTO field becomes its description.

**Where it is on.** In development, always. In production only with
`SWAGGER_ENABLED=true` plus `SWAGGER_USER` and `SWAGGER_PASSWORD` (16+
characters); the browser asks for them before showing the page, and the API
refuses to start if they are missing. Locally, setting the two also turns the
password on.
