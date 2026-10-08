# Solar Panel

Admin app for the solar panel company: a React frontend and a NestJS API in one
repo (npm workspaces).

```
apps/
  web/   React + Vite + Mantine   (package "solar-panel-company")  :5173
  api/   NestJS + Prisma          (package "nestjs-api")           :3001
```

In development the web app proxies `/api/*` to the API (see
`apps/web/vite.config.ts`).

## Setup

```bash
npm install                 # installs both apps, generates the Prisma client
cp apps/api/.env.example apps/api/.env   # then fill in DATABASE_URL, JWT_SECRET, ...
npm run db:migrate          # apply database migrations
```

## Everyday commands (run from the repo root)

| Command              | What it does                                   |
| -------------------- | ---------------------------------------------- |
| `npm run dev`        | API and web together (one terminal)            |
| `npm run dev:api`    | API only, in watch mode                        |
| `npm run dev:web`    | Web only (runs type-check, lint, format first) |
| `npm run build`      | Build both (`apps/api/dist`, `apps/web/dist`)  |
| `npm run lint`       | Lint both apps                                 |
| `npm run type-check` | Type-check both apps                           |
| `npm run db:migrate` | `prisma migrate dev`                           |
| `npm run db:studio`  | Prisma Studio                                  |
| `npm run db:seed`    | Seed the database                              |
| `npm run seed:demo`  | Add demo data (`seed:demo:remove` removes it)  |

Any script of one app: `npm run <script> -w nestjs-api` or
`npm run <script> -w solar-panel-company`.

## Adding dependencies

Install into the app that uses it:

```bash
npm install some-package -w solar-panel-company
npm install some-package -w nestjs-api
```

There is one `package-lock.json`, at the root.
