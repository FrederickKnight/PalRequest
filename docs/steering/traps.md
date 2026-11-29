---
title: Code traps
description: Known traps that give false results or confusing errors (silent passes, local vs CI differences, tool quirks of drizzle-kit, wrangler, vitest-pool-workers, pnpm, Prettier, Docker on Windows, make, palsphere data and image paths), each with symptom, cause and fix. Inherited from roundtable plus PalRequest-specific ones.
when: Before debugging a failure that looks wrong or a check that passes suspiciously, and when touching migrations, tests, typed bindings, Docker/Compose, the Makefile, dependencies or tool versions. Add an entry whenever a new trap is found.
inclusion: on-demand
---

# Code traps

Each entry: **symptom**, then cause and fix. Add a new entry as soon as a trap costs time; keep the
fix in the code too, so the trap cannot come back silently.

## Checks that pass when they should fail

- **The migration drift check says "match" although a model changed.**
  drizzle-kit, given an absolute `--out`, cannot find the existing snapshots, prints an error and still
  exits 0. `scripts/check-migrations.ts` passes a relative `--out` and fails on a non-zero exit or any
  "error" in drizzle-kit's output. Only shows up once `migrations/` has history: test drift checks with
  at least one existing migration.
- **A verification step "passes" while the command failed.**
  `cmd | tail` / `cmd | grep` return the exit code of the last command in the pipe. When checking a
  result, test the command's own exit code (`${PIPESTATUS[0]}` in bash, or no pipe at all).
- **A green check with nothing to check.** An empty `migrations/` makes the migration test trivially
  true. When a check guards something that does not exist yet, prove it once by hand with a throwaway
  case (a probe model, a deliberate lint violation, an uncovered function) and remove it afterwards.

## Migrations

- **`D1_ERROR: SQL code did not contain a statement` in every test file.**
  `make migrate-custom` writes a comment line with **no trailing newline**. SQL appended on that same
  line becomes part of the comment. `wrangler d1 migrations apply` then applies it as a no-op (and
  records it as applied!), while the test setup rejects it. Always write the SQL on a new line below
  the comment.
- **Prettier fails on files nobody wrote.** `drizzle-kit` generates `migrations/meta/*.json`; they are
  in `.prettierignore`. Same for `worker-configuration.d.ts`. Every new generated path goes there too.

## Local vs CI differences

- **`format:check` fails locally but passes in CI.** Windows checkouts with `core.autocrlf` get CRLF;
  Prettier wants LF. `.gitattributes` forces `eol=lf`; do not remove it.
- **Typed bindings differ between machines.** `wrangler types` reads the local `api/.dev.vars`. The
  `types` script uses `--env-file .dev.vars.example` so types come from the committed template, and
  `--strict-vars=false` so vars overridden at deploy (`VERSION`) are `string`, not a literal.
- **Tests see a secret locally but not in CI.** `vitest-pool-workers` also loads `api/.dev.vars` when it
  exists. Every Worker secret needs a fixed fake value in the test bindings of `vitest.config.ts`,
  which overrides the local file.
- **A file the build needs is missing from the image.** `.dockerignore` patterns like `.dev.vars.*`
  also match `.dev.vars.example`. Templates are re-included with `!**/*.example` lines; check new
  ignore patterns against files the image needs.

## Docker and Compose

- **`wrangler dev` dies with `service internet: TLS configuration: ... No CA certificates were loaded
  from the system`.** Recent workerd (seen with wrangler 4.169) loads the system CA store at startup,
  and `node:22-bookworm-slim` ships none. The `Dockerfile` base stage installs `ca-certificates`; keep
  it. roundtable will hit the same error when its wrangler is upgraded.

- **`make deploy` ships old code.** The `deploy` service runs from the `ci` image, which copies the
  sources at build time. `WRANGLER_DEPLOY` runs with `--build`; keep it.
- **A new dependency is "not found" in the dev container.** Named `node_modules` volumes are only
  filled from the image when first created. The `dev` command runs `pnpm install --frozen-lockfile`
  before `wrangler dev`; for one-off `make` targets after a lockfile change, run `make up` once first.
- **`the working directory 'C:/Program Files/Git/app/api' is invalid`.** Git Bash rewrites POSIX paths
  passed to native programs (`docker ... -w /app/api`). Prefix the command with `MSYS_NO_PATHCONV=1`.
  `make` itself is not affected.
- **Random container names in `docker ps`.** Every container, image, volume and Compose project has a
  fixed `palrequest-*` name. Ad-hoc `docker run` needs `--name` too.

## Tool versions (constraints, not preferences)

Upgrading any of these breaks something unrelated; see `tech.md` for the current pins.
- TypeScript newer than `~6.0`: typescript-eslint 8 only supports `<6.1` (peer warning, then odd lint).
- Vitest 5: `@cloudflare/vitest-pool-workers` 0.22 requires Vitest 4. Keep every workspace on the
  same major.
- `compatibility_date` newer than the workerd bundled with vitest-pool-workers: tests and `wrangler dev`
  would run with different dates.
- pnpm 12 skips dependency build scripts unless approved: `esbuild` and `workerd` are listed in
  `allowBuilds` of `pnpm-workspace.yaml`; a new native dependency needs its entry.
- With `CI` set, pnpm defaults to `--frozen-lockfile`; adding a dependency in a CI-like shell needs
  `--no-frozen-lockfile`.
- GNU make 3.81 (macOS default, old GnuWin32 on Windows) lacks `$(file)`: `make setup` silently
  creates empty files. Require make >= 4.2.

## TypeScript and tests

- **`defineConfig(async () => ...)` does not typecheck in `vitest.config.ts`.** Use a top-level
  `await` and pass a plain object.
- **`no-unnecessary-type-assertion` on `(await res.json()) as T`.** Workers' `Response.json` is
  generic: write `await res.json<T>()`.
- **Node APIs in `api/`.** The Worker must not see Node types. Code that runs on Node
  (`api/scripts/`) has its own `tsconfig.json` with `types: ["node"]`.
- **A malformed JSON body answers 500.** `@hono/zod-validator` throws Hono's `HTTPException`; `onError`
  must keep its status (it answers `http_error`), not treat it as unknown.
- **Layer rules miss relative imports.** `no-restricted-imports` patterns need both `**/models` and
  `**/models/**` to catch `../models` and `../models/x`.

## Makefile

- **`$(info ...)` swallows the rest of the file or prints garbage.** Parentheses inside `$(info)` must
  balance: `(needs .env)` needs the closing `)` of `$(info` after it.
- Recipes must stay single commands without shell syntax; they run under `cmd.exe` on Windows
  (`commands.md`).

## Noise that is not a problem

- `wrangler types` suggests installing `@types/node` ("Node.js compatibility enabled"). Ignore it: the
  Worker must not use Node APIs.
- `make help` ends with "Nothing to be done for 'help'": the target only prints.

## Local machine (Windows, this setup)

- **`CreateFile ... Access is denied` / `mkdir /run/desktop/mnt/host/...: permission denied` on a bind
  mount.** Docker Desktop runs as a different Windows user than the one owning the repo. That user
  needs modify rights on the repo folder and list/traverse (`RX`, no inheritance) on its parent folders.
- **`error getting credentials ... A specified logon session does not exist`.** The Windows credential
  helper fails when Docker is driven from a different user or a non-interactive session. Public images
  do not need credentials: use a `DOCKER_CONFIG` whose `config.json` has no `credsStore` and keep the
  `docker-credential-*` helpers off the `PATH`.

## palsphere data and images

- **A Pal image answers 404 although the Pal exists.** palsphere serves `pals-lg/{codename}.webp`
  only with the codename **lowercased** (`sakurasaurus.webp`, not `SakuraSaurus.webp`). Lowercase it
  before building the URL and the R2 key.
- **A passive "is not found" by codename.** Passives in `skills.json` are keyed by `id`; they have no
  `codename` field (active skills do).
- **`innatePassives` does not match passive ids.** In `species.json` it lists passive **names**
  (`"Earth Emperor"`), so it has to be resolved through `passiveSkills[].name`.
- **`data_version` changed but the game did not.** It is the manifest `revision`, not `game.version`:
  palsphere re-extracts within the same game version, so a reload may bring a new version with the
  same game build.
- **`scripts/catalog.ts` fails with `ERR_MODULE_NOT_FOUND` for a file in `src/`.** Node only loads
  relative imports with their `.ts` extension, while the Worker code imports without one. Keep
  `src/sync/catalog.ts` free of relative imports (packages only).

## Workers runtime

- **`TypeError: Illegal invocation` when calling an injected `fetch`.** workerd's `fetch` fails when
  called as a method of another object (`deps.fetcher(url)`). Inject a wrapper,
  `(input, init) => fetch(input, init)`, as `routes/images.ts` does.

## Running next to roundtable

- **`Access is denied` on the bind mount of this repo only.** The Docker Desktop user (`elian`) was
  granted Modify on the roundtable folder, not on this one. Grant it here too:
  `icacls "C:\Users\dev\dev\FREDERICK\PalRequest" /grant "ELIANNEKNIGHT\elian:(OI)(CI)(M)"`.

- **`make up` fails with "port is already allocated".** roundtable uses host port 8787; PalRequest
  uses 8788 (`PORT` in `.env`). Inside the container both listen on 8787.
