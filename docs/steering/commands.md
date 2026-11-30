---
title: Commands (Makefile)
description: How to install make, every make target (dev, tests, lint/format, CI, Drizzle migrations, per-target deploy to staging/production) with their fixed container names, how to reset staging, and the rules for adding new targets portably across Windows, macOS and Linux.
when: When running the project, migrations, tests or deploys, when a command is repeated, or when adding or changing a Makefile target.
inclusion: on-demand
---

# Commands (Makefile)

Every repeated command goes through `make` (D6). Targets only wrap Docker Compose, so the host needs
just Docker and make: no Node, pnpm or wrangler installed locally.

## Installing make
| OS | Command |
|---|---|
| Windows | `scoop install make`, or `winget install ezwinports.make` if winget is available (then open a new terminal) |
| macOS | `brew install make`, then run `gmake` (the bundled make 3.81 lacks `$(file)`) |
| Linux / GitHub Actions | preinstalled (`sudo apt install make` if missing) |

GNU make **4.2 or newer** is required. No `sh` is needed on Windows: recipes are written to run under
`cmd.exe`, and they also work if make picks up an `sh` from the PATH.

## Targets
Every target runs its container under a fixed `palrequest-*` name.

| Target | What it does |
|---|---|
| `make` / `make help` | List the targets |
| `make setup` | Create `.env` and `api/.dev.vars` from their templates; never overwrites (D5) |
| `make lock` | Regenerate `pnpm-lock.yaml` in a plain Node container, without the dev image (first time, or when the lockfile is missing or broken) |
| `make up` / `make down` | Build if needed and start in the background / stop the dev servers (follow them with `make logs`): the SPA with hot reload on `http://localhost:5173` (use this one while developing) and the Worker on `http://localhost:8788` (API, images and the last SPA build); local state is kept. Edits reload automatically |
| `make logs` | Follow the dev server logs |
| `make shell` | Shell inside the dev container |
| `make test` | Run the tests once |
| `make lint` / `make format` | Run ESLint / rewrite files with Prettier |
| `make fix` | Rewrite files with Prettier, then apply ESLint's auto-fixes (unnecessary assertions, import style...). Run it before `make ci`; what remains needs a hand fix |
| `make ci-lint` | The PR `lint` check on a freshly built image: typecheck, ESLint, Prettier check, migration drift check |
| `make ci-test` | The PR `test` check on a freshly built image: tests with 100% coverage |
| `make ci` | Both checks, one after the other |
| `make types` | Regenerate typed bindings (`wrangler types`, typed from `.dev.vars.example`) |
| `make catalog-sql` | Download palsphere-data, validate and normalise it, and write `api/.catalog/catalog.sql` plus `pals.json` / `passives.json` to inspect (ignored). Touches no database |
| `make catalog env=<local|staging|production>` | `catalog-sql`, then apply the SQL to that target's D1 (`local` uses the dev container; the others use `.env` credentials). Idempotent; run it after a game patch, once the target's migrations are applied |
| `make migrate-create name=<snake_case>` | Generate a migration from the Drizzle models (`drizzle-kit generate`) |
| `make migrate-custom name=<snake_case>` | Empty SQL migration for hand-written changes (write the SQL on a new line below the comment) |
| `make migrate-local` | Apply pending migrations to the local (emulated) D1 |
| `make migrate-status` | List local migrations and their state |
| `make migrate-remote env=<staging\|production>` | Apply pending migrations to that target's D1 (uses `.env` credentials) |
| `make secret env=<staging|production> name=<NAME>` | Set a Worker secret on that target; wrangler asks for the value in the terminal (uses `.env` credentials). Every secret in `api/.dev.vars.example` must be set this way on each target before its first deploy |
| `make deploy env=<staging\|production> [version=<sha>]` | Rebuild the image and `wrangler deploy --env` to that target (uses `.env` credentials); `version` defaults to `manual` |
| `make reset` | Stop the stack and **delete** its volumes: local D1/R2 state and `node_modules` |

First run: `make setup` -> `make lock` (only while there is no lockfile) -> `make up`. After changing dependencies, `make up` reinstalls them in the
container before starting. One-time Cloudflare setup and how to reset `staging`: `README.md`.

Deploys normally run from GitHub Actions on push to `staging` / `main` (D17). The local `deploy` and
`migrate-remote` targets are for the one-time setup and emergencies.

Overridable variables: `PM` (package manager, default `pnpm`), `D1` (D1 binding name, default `DB`),
`APP_DIR` (repo path inside the container, default `/app`), `COMPOSE`.

## Assumptions on the Compose files
The targets expect, in `docker-compose.yml`:
- a `dev` service with the repo mounted at `APP_DIR` and the local state volume, running both `wrangler dev` and Vite;
- a `deploy` service under a `deploy` profile (not started by `make up`), the only one that receives
  `CLOUDFLARE_*` from `.env` .

And in `docker-compose.ci.yml` the `lint` and `test` services. GitHub Actions runs `make ci-lint` and
`make ci-test` as two parallel jobs, so CI and local use the same entry points.

## Rules for new targets
- A command that is typed more than once becomes a target, documented in the table above.
- On Windows make runs recipes with `cmd.exe`. Each recipe line must be a single command with no shell
  syntax (`&&`, `||`, `[ ]`, `cp`, single quotes, `$$VAR`).
- Put logic in make functions (`$(if)`, `$(wildcard)`, `$(error)`, `$(file)`), which behave the same everywhere.
- Required arguments are validated with `$(if $(x),,$(error ...))` and a usage example.
- Targets that touch Cloudflare use the `deploy` service. Destructive targets say so in `help`.
