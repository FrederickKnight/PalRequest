---
title: Tech stack and Cloudflare limits
description: Stack (Hono on Workers, D1 with Drizzle, R2, React SPA with React Router and Tailwind as static assets, catalog loaded by hand) and tooling, version pins that are constraints, the Workers Free and R2 limits that shape the design (shared with roundtable on the same account), how D1 is accessed, and the Docker dev/CI setup.
when: When writing code, designing storage, the sync or the image cache, the catalog load, estimating usage against the Free plan, configuring wrangler, or touching Docker/CI.
inclusion: on-demand
---

# Tech stack

| Piece | Purpose |
|---|---|
| Hono on Workers | HTTP API, image proxy |
| D1 + Drizzle ORM | Source of truth: pals, passives, users, invites, sessions, requests. Drizzle defines the models and generates migrations (D10) |
| R2 (`IMAGES`) | Cached Pal portraits and element icons (D14) |
| Static assets | React SPA in `web/` (D21), built by Vite into `web/dist` and served by the same Worker (D1). `assets.run_worker_first` sends `/api/*`, `/img/*` and `/health` to Hono; any other unknown path answers `index.html` (client-side routing) |
| KV | Not used. Only if sessions or caching need it, with a new decision |

Tooling (D8): pnpm workspaces, TypeScript strict, Vitest with `@cloudflare/vitest-pool-workers` and
Istanbul coverage, ESLint (typescript-eslint) + Prettier, Zod with `@hono/zod-validator`, UUIDv7 via `uuid`.
Web (D21): React 19, React Router 7 (library mode), Tailwind CSS 4 through `@tailwindcss/vite`, Vitest
with jsdom and Testing Library, `v8` coverage (`api/` stays on Istanbul: workerd has no V8 coverage).

Version pins that are constraints, not preferences (same as roundtable):
- TypeScript `~6.0`: typescript-eslint 8 supports `<6.1`.
- Vitest `^4.1` in every workspace: `@cloudflare/vitest-pool-workers` 0.22 requires Vitest 4.
- `compatibility_date` not newer than the workerd bundled with `@cloudflare/vitest-pool-workers`.

## Cloudflare plan: Workers Free (D16)
On Free, exceeding a limit makes that operation **fail** until 00:00 UTC; it is never billed. Limits are
**per account**, and this account also runs roundtable (staging and production): every Worker shares them.

| Service | Free limit |
|---|---|
| Workers | 100,000 requests/day (then error 1027); 10 ms CPU per invocation; 50 external + 1,000 Cloudflare subrequests per invocation |
| D1 | 5 M rows read/day, 100 k rows written/day, 5 GB total |
| Static assets | Requests are free and unlimited; up to 20,000 files, 25 MiB each |
| R2 (free tier) | 10 GB-month storage, 1 M Class A (writes) and 10 M Class B (reads) per month, no egress cost |

**R2 is the exception:** it is enabled with a payment method and, unlike Workers Free, it **bills** past
the free tier instead of failing. Expected use is about 10 MB and a few thousand operations a month.

Rules:
- Images are served with a long `Cache-Control` so browsers do not ask the Worker again.
- The catalog is never parsed by the Worker: parsing `species.json` and `skills.json` takes about 20 ms
  of CPU, twice the Free limit (D19). `make catalog` does it on the author's machine and writes D1
  through wrangler.
- No product that requires Workers Paid (Queues, Containers...) without a new decision.
- GitHub Actions: private repo on GitHub Free has 2,000 min/month, shared with roundtable; keep the
  spending limit at $0.

## D1 access
- D1 is reached through its binding, not TCP: **no connection pool**. The Drizzle client is created per request.
- Each query is a round trip: group related statements with `db.batch()` (also atomic).
- One query at a time per database: keep queries short and indexed.
- Business rules that must hold even under races (5 active requests per user) also live in the
  database as triggers, written by hand with `make migrate-custom` (Drizzle does not generate triggers).

## Docker (dev and CI only)
Production runs only on Cloudflare (`wrangler deploy`); there is no production container (D4).
Docker gives the same dev/CI environment everywhere, with D1 and R2 emulated by Miniflare:
- `Dockerfile` (multi-stage, glibc image `node:22-bookworm-slim`: workerd does not run on Alpine), targets `dev` and `ci`.
- `docker-compose.yml`: one `dev` container runs `wrangler dev` (host port `8788`; roundtable uses `8787`)
  and Vite with hot reload (host port `5173`, `WEB_PORT`), which forwards `/api`, `/img` and `/health` to
  wrangler inside the container. Local state in a named volume; a `deploy` service (profile) is the only
  one receiving `CLOUDFLARE_*`.
- The `ci` image builds the SPA (`pnpm build`): CI fails if it does not compile, and `deploy` ships that `web/dist`.
- `docker-compose.ci.yml`: `lint` (typecheck, lint, format, migration drift) and `test` (coverage)
  services. GitHub Actions runs them as two parallel checks through `make ci-lint` and `make ci-test`.
- `node_modules` lives inside the container (workerd binaries are platform-specific).
- Compose's `.env` only feeds Compose and the CLI; Worker secrets reach `wrangler dev` through
  `api/.dev.vars` in the bind mount (D5).
- Hot reload on Windows works with the plain bind mount (checked in roundtable).

## Conventions
Documented in `structure.md`.
