# Recetas portables: en Windows make usa cmd.exe, así que cada receta es un único comando docker
# sin sintaxis de shell. La lógica (validaciones, copiar plantillas) va en funciones de make.
# Cada contenedor lleva nombre propio `palrequest-*` (docs/steering/commands.md).

COMPOSE     ?= docker compose
COMPOSE_CI  ?= docker compose -f docker-compose.ci.yml
PM          ?= pnpm
APP_DIR     ?= /app
D1          ?= DB
NODE_IMAGE  ?= node:22-bookworm-slim
version     ?= manual
CATALOG_SQL ?= .catalog/catalog.sql

RUN             = $(COMPOSE) run --rm
WRANGLER        = $(RUN) --name palrequest-wrangler -w $(APP_DIR)/api dev $(PM) exec wrangler
DRIZZLE         = $(RUN) --name palrequest-migrate -w $(APP_DIR)/api dev $(PM) exec drizzle-kit
WRANGLER_DEPLOY = $(COMPOSE) --profile deploy run --rm --build --name palrequest-deploy deploy $(PM) exec wrangler
# La imagen ci define CI=true y wrangler se niega entonces a preguntar nada; secret put necesita
# preguntar el valor, así que aquí se anula (CI=false, que ci-info no cuenta como CI).
WRANGLER_ASK    = $(COMPOSE) --profile deploy run --rm --build -e CI=false --name palrequest-secret deploy $(PM) exec wrangler

# Aborta antes de ejecutar nada si falta un argumento o no es válido.
require-name = $(if $(name),,$(error Missing name. Usage: make $@ name=add_users))
require-env  = $(if $(filter staging production,$(env)),,$(error Missing or invalid env. Usage: make $@ env=staging|production))
require-target = $(if $(filter local staging production,$(env)),,$(error Missing or invalid env. Usage: make catalog env=local|staging|production))

.DEFAULT_GOAL := help
.PHONY: help setup lock up down logs shell test lint format fix ci ci-lint ci-test types \
        catalog-sql catalog catalog-env migrate-create migrate-custom migrate-local migrate-status migrate-remote secret deploy reset

help:
	$(info Usage: make <target>)
	$(info )
	$(info   setup                          Copy .env.example and api/.dev.vars.example (never overwrites))
	$(info   lock                           Regenerate pnpm-lock.yaml without the dev image (first time or broken lockfile))
	$(info   up                             Start the dev servers in the background: SPA on http://localhost:5173, Worker on http://localhost:8788)
	$(info   down                           Stop the dev stack (keeps local D1/R2 state))
	$(info   logs                           Follow dev server logs)
	$(info   shell                          Open a shell in the dev container)
	$(info   test                           Run the tests once in the dev container)
	$(info   lint                           Run ESLint in the dev container)
	$(info   format                         Format the code with Prettier)
	$(info   fix                            Prettier, then the auto-fixable ESLint rules; run it before make ci)
	$(info   ci-lint                        PR check "lint": typecheck, ESLint, Prettier, migration drift)
	$(info   ci-test                        PR check "test": tests with 100% coverage)
	$(info   ci                             Both PR checks, one after the other)
	$(info   types                          Regenerate the typed bindings (wrangler types))
	$(info   catalog-sql                    Download palsphere-data and write api/.catalog/catalog.sql plus JSON to inspect)
	$(info   catalog env=<target>           Regenerate the catalog SQL and load it into the local, staging or production D1)
	$(info   migrate-create name=x          Generate a migration from the Drizzle models)
	$(info   migrate-custom name=x          Create an empty migration for hand-written SQL)
	$(info   migrate-local                  Apply pending migrations to the local D1)
	$(info   migrate-status                 List local migrations and their state)
	$(info   migrate-remote env=<target>    Apply pending migrations to staging or production (needs .env))
	$(info   secret env=<target> name=X     Set a Worker secret on staging or production; asks for the value (needs .env))
	$(info   deploy env=<target> [version=] Deploy to staging or production (needs .env; version defaults to manual))
	$(info   reset                          Stop the stack and DELETE the local D1/R2 state)

# $(file) en lugar de cp/copy: funciona igual en cmd, PowerShell y sh.
setup:
	$(if $(wildcard .env),$(info .env already exists, skipped),$(file >.env,$(file <.env.example))$(info Created .env))
	$(if $(wildcard api/.dev.vars),$(info api/.dev.vars already exists, skipped),$(file >api/.dev.vars,$(file <api/.dev.vars.example))$(info Created api/.dev.vars))

# Sin la imagen de dev: su `pnpm install --frozen-lockfile` falla justo cuando falta el lockfile.
# --store-dir fuera de /app: si no, pnpm deja su store en la raíz del repo (traps.md).
lock:
	docker run --rm --name palrequest-lock -e COREPACK_ENABLE_DOWNLOAD_PROMPT=0 -v "$(CURDIR):/app" -w /app $(NODE_IMAGE) corepack pnpm install --lockfile-only --store-dir /tmp/pnpm-store

# En segundo plano: la terminal queda libre; los logs se siguen con `make logs`.
up:
	$(COMPOSE) up --build -d

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f dev

shell:
	$(RUN) --name palrequest-shell dev bash

test:
	$(RUN) --name palrequest-test dev $(PM) test

lint:
	$(RUN) --name palrequest-lint dev $(PM) lint

format:
	$(RUN) --name palrequest-format dev $(PM) format

fix:
	$(RUN) --name palrequest-fix dev $(PM) fix

ci-lint:
	$(COMPOSE_CI) run --rm --build --name palrequest-ci-lint lint

ci-test:
	$(COMPOSE_CI) run --rm --build --name palrequest-ci-test test

# Prerrequisitos en lugar de `&&`: portable a cmd.exe y se detiene en el primer fallo.
ci: ci-lint ci-test

catalog-sql:
	$(RUN) --name palrequest-catalog -w $(APP_DIR)/api dev $(PM) catalog

# catalog-env va primero: si falta env, falla antes de bajar nada. El deploy service lee el SQL de su
# imagen (--build), así que catalog-sql tiene que correr antes en el mismo make.
catalog: catalog-env catalog-sql
	$(if $(filter local,$(env)),$(WRANGLER) d1 execute $(D1) --local --file $(CATALOG_SQL),$(WRANGLER_DEPLOY) d1 execute $(D1) --remote --env $(env) --file $(CATALOG_SQL) --yes)

catalog-env:
	$(require-target)

types:
	$(RUN) --name palrequest-wrangler -w $(APP_DIR)/api dev $(PM) types

migrate-create:
	$(require-name)
	$(DRIZZLE) generate --name $(name)

migrate-custom:
	$(require-name)
	$(DRIZZLE) generate --custom --name $(name)

migrate-local:
	$(WRANGLER) d1 migrations apply $(D1) --local

migrate-status:
	$(WRANGLER) d1 migrations list $(D1) --local

migrate-remote:
	$(require-env)
	$(WRANGLER_DEPLOY) d1 migrations apply $(D1) --remote --env $(env)

# wrangler pide el valor por la terminal: nunca queda en el historial ni en .env.
secret:
	$(require-env)
	$(require-name)
	$(WRANGLER_ASK) secret put $(name) --env $(env)

deploy:
	$(require-env)
	$(WRANGLER_DEPLOY) deploy --env $(env) --var VERSION:$(version)

reset:
	$(COMPOSE) down -v
