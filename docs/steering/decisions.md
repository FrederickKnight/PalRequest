---
title: Decision log
description: Decisions taken and their rationale (including what was rejected), plus open questions (PalBreed link format, domains).
when: Before proposing a change to architecture or anything already decided, and when closing a new decision (add it here).
inclusion: on-demand
---

# Decision log

D2 to D12 adopt roundtable's equivalents (`../roundtable/docs/steering/decisions.md`), so both repos work the same way.

| # | Decision | Why | Rejected |
|---|---|---|---|
| D1 | 100% Cloudflare: one Hono Worker serves the API, the image proxy and the React SPA as static assets | Free hosting for a small private group; one deploy | Separate Pages project for the SPA; a VPS |
| D2 | Setup and conventions copied from roundtable (Docker + make, docs layout with frontmatter, layered API, 100% coverage) | Same author and Cloudflare account; one way of working | Starting from a template |
| D3 | Two long-lived branches, `staging` and `main`; each branch starts from `main`, PR into `staging` (merge commit), then PR into `main` (squash); `staging` is never merged into `main` (`git-workflow.md`) | Production only receives what was chosen | Promoting `staging` to `main` |
| D4 | Production is Cloudflare-native (`wrangler deploy`); Docker is for dev and CI only | Same environment everywhere | Cloudflare Containers (Paid) |
| D5 | Config split by consumer: Worker secrets in `api/.dev.vars` / `wrangler secret put`; non-secret values in `vars`; Compose/CLI values in a root `.env`; fixed fake test bindings | Workers have no `process.env`; the Cloudflare token must never become a Worker binding | One `.env` for everything |
| D6 | `make` is the single entry point for repeated commands; recipes portable to `cmd.exe` | Host needs only Docker + make | npm scripts on the host; shell scripts |
| D7 | Commit messages `type[scope]:short message`, blank line, one-line long message (`commits.md`) | Author's convention | Conventional Commits |
| D8 | Tooling: pnpm workspaces, Vitest with `@cloudflare/vitest-pool-workers` + Istanbul, ESLint + Prettier, Zod with `@hono/zod-validator` | Tests run in the real runtime | npm/yarn; Jest; Biome |
| D9 | API conventions: `/api/v1`; UUIDv7 `TEXT` ids; epoch ms `INTEGER` dates, ISO 8601 UTC in the API; errors as `{ error: { code, message } }`; English status values (the request statuses are in D23) | Same as roundtable; identifiers are English | The brief's `INTEGER` autoincrement ids, `datetime('now')` and Spanish status values |
| D10 | API code in layers `routes/` -> `services/` -> `models/` (Drizzle) plus `schemas/`; drizzle-kit generates migrations, triggers are hand-written | Typed models as the schema source; CI catches drift | Hand-written SQL with repositories |
| D11 | Two PR checks, `lint` and `test`, as parallel jobs over the CI compose stack | Clearer failures | One sequential check |
| D12 | Every phase's `tasks.md` ends with a `## Waves` JSON block (`docs/phases/README.md`) | Ordered, testable steps | Prose waves |
| D13 | Game data from palsphere-data; `data_version` = manifest `revision` | Extracted from the 1.0.x client, updated weekly, stable v1 contract | PalCalc (not 1.x), PalBreed (no passives, no API), scraping paldb.cc |
| D14 | Images cached in R2, filled lazily by `/img/...` from palsphere.app; the frontend never hotlinks | Each image is downloaded once; works if palsphere is slow; about 10 MB fits the R2 free tier | Static assets bundled at build time (needs a redeploy per new Pal); hotlinking |
| D15 | English only for now: no `name_es` / `description_es`, no `data/i18n/es.json` | The source has no Spanish; about 400 entries to translate by hand | Own Spanish JSON from day one |
| D16 | Workers Free plan, sharing the account (and its limits) with roundtable; R2 free tier enabled with a payment method | Enough for a small group | Workers Paid |
| D17 | Deploy targets `staging` -> `palrequest-stg.jfknight.dev`, `main` -> `palrequest.jfknight.dev`, deployed from GitHub Actions | Same model as roundtable | `*.workers.dev` |
| D18 | Phases are opt-in: unless the user asks for a phase, work is planned in chat and goes straight to code, with the same rules for tests, coverage, verification and commits | A small private project; the requirements -> design -> tasks cycle is overhead unless a piece is big enough to want it | Roundtable's mandatory phase cycle for every change |
| D19 | The catalog (Pals, passives) is loaded by hand with `make catalog env=<target>`: a Node script downloads and normalises palsphere-data and writes SQL that wrangler applies to D1. Only breedable Pals are stored | The game patches rarely; parsing the catalog takes about 20 ms of CPU, twice the Workers Free limit, so the Worker never does it. Non-breedable entries cannot be requested and many have no name | Daily Cron Trigger in the Worker (CPU limit); GitHub Action posting to an internal endpoint (an extra workflow and secret for something that changes rarely); trimming the JSON before parsing (depends on key order) |

| D20 | Accounts with username + password. A new user registers with a single-use invite token created by the admin from the UI; the very first account (the admin) is created on a setup screen that only works while no user exists and asks for the `SETUP_TOKEN` Worker secret. Password hashed with PBKDF2 (WebCrypto), session in a cookie | Simplest flow for a small group, no external app or redirect URIs to manage. Discord can be linked to an account later if an integration needs it | Discord OAuth (app registration, a redirect URI and a secret per target, for no gain yet); Discord OAuth gated by guild membership; creating the first admin and the invites with a script (the admin wants to do it from the UI) |
| D21 | Web stack: React 19 + Vite, React Router 7 in library mode, Tailwind CSS 4, Vitest + jsdom + Testing Library at 100% coverage with the `v8` provider (istanbul duplicated functions of the compiled JSX, `traps.md`). The look stays minimal (no brand colours, effects or animations) until a visual design is chosen. In dev one container runs wrangler and Vite together, Vite forwarding `/api`, `/img` and `/health` | React was already chosen (D1). Library-mode routing is enough for a small SPA served as static assets; Tailwind keeps chips, cards and tables quick to style without hand-written CSS. One container means one `pnpm install` over the shared `node_modules` volumes | React Router framework mode or TanStack Router (more setup for no gain here); CSS Modules or plain CSS; a separate Compose service for Vite (two concurrent installs on the same volumes) |
| D22 | Every active passive of the catalog (110) can be requested; the admin judges whether a combination is possible when working the queue | The data has no "inheritable" flag, and restricting to passives with an `availability` plus innates would block 28, among them Legend and the element Emperors that can probably be inherited. The queue is the admin's own, so an impossible request costs a cancel, not a bug | Only `availability` + innate passives (blocks valid ones); a hand-made blocklist (to maintain after every patch) |
| D23 | Request statuses are `pending`, `in_progress`, `completed` and `cancelled`; the 5-request limit counts the ones not finished (`pending` + `in_progress`). The owner can edit a request while it is `pending`; the admin moves it with one click (start, complete) | The admin works one request at a time and hands it over in game: a separate `ready` and `delivered` added a click with no meaning. Editing stops once the admin has started, so a friend cannot change a Pal being bred | The brief's `pending`, `in_progress`, `ready`, `delivered`, `cancelled`; editing at any status |

## Open questions
- **PalBreed link:** URL format of palbreed.com for a given Pal, not checked yet.
- **Domains:** `palrequest(-stg).jfknight.dev` is a proposal; confirm before the first deploy.
