# DN Workshop

Single-restaurant, pickup-only ordering website with a Thai UI, built with Next.js 16.5.3, Prisma 7.10.1, and PostgreSQL 19 in Docker.

## Getting started

1. Copy `.env.example` to `.env`.
2. Install dependencies with `pnpm install`.
3. Start PostgreSQL with `pnpm db:up`.
4. Apply migrations with `pnpm db:migrate`.
5. Seed the Thai sample Menu with `pnpm db:seed`.
6. Start the app with `pnpm dev` and open [http://localhost:3000](http://localhost:3000).

PostgreSQL listens on `127.0.0.1:5433` and provisions both `dn_workshop` (development) and `dn_workshop_test` (tests) on first initialization.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Next.js development server |
| `pnpm build` | Build the app for production |
| `pnpm start` | Start the production server |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Generate Next.js route types and run TypeScript |
| `pnpm test` | Run Vitest database-seam tests against `TEST_DATABASE_URL` |
| `pnpm db:up` | Start PostgreSQL and wait for it to become healthy |
| `pnpm db:down` | Stop the PostgreSQL container |
| `pnpm db:generate` | Generate the Prisma Client into `src/generated/prisma` |
| `pnpm db:migrate` | Apply migrations to the development database |
| `pnpm db:seed` | Reset application data and insert the Thai sample Menu |
| `pnpm db:studio` | Open Prisma Studio |
