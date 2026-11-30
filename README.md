# PalRequest

Private breeding-request site for the friends of a Palworld dedicated server. Friends ask for a Pal with
up to 4 passive skills; the admin breeds it and moves the request through its statuses until it is
delivered. Runs 100% on Cloudflare (Hono on Workers, D1 with Drizzle, R2). The Pal catalog is loaded
by hand with `make catalog env=<target>` after a game patch.

> Status: foundations, the Pal catalog, the R2 image cache, the React SPA shell, accounts with invites, requests and the admin queue. Next: first deploy. See `docs/steering/roadmap.md`.

## Deploy targets

| Target | Branch | URL | Worker | D1 | R2 |
|---|---|---|---|---|---|
| staging | `staging` | https://palrequest-stg.jfknight.dev | `palrequest-stg` | `palrequest-stg` | `palrequest-images-stg` |
| production | `main` | https://palrequest.jfknight.dev | `palrequest` | `palrequest` | `palrequest-images` |

Both run on the Cloudflare Workers Free plan, in the same account as roundtable.

## Quickstart

Requirements: Docker and GNU make >= 4.2 (see `docs/steering/commands.md`). No Node or pnpm on the host.

```bash
make setup   # first time: creates .env and api/.dev.vars from the templates (set SETUP_TOKEN in api/.dev.vars)
make lock    # first time only, while there is no pnpm-lock.yaml
make up      # in the background: SPA on http://localhost:5173, Worker on http://localhost:8788
make migrate-local  # apply new migrations to the local D1
make ci      # the same two checks the PR runs (lint, test)
```

## Workflow

1. Branch from `main`.
2. Open a PR into `staging`; the `lint` and `test` checks must pass. Merging deploys it to staging.
3. Open a second PR from the same branch into `main`; merging deploys it to production.
4. `staging` is never merged into `main`. Hotfixes go straight to `main` and are synced into `staging`.

Details: `docs/steering/git-workflow.md`. Commit messages: `docs/steering/commits.md`.

## One-time Cloudflare and GitHub setup

1. **Tokens:** the local `.env` holds a setup token with Workers Scripts Edit, D1 Edit and Workers R2
   Storage Edit, plus the account ID. The CI token (GitHub secrets) needs Workers Scripts Edit, D1 Edit
   and Workers R2 Storage Edit.
2. **Storage:** create the D1 databases and R2 buckets of the table above in the deploy container:
   `docker compose --profile deploy run --rm --name palrequest-deploy deploy pnpm exec wrangler d1 create <name>`
   and `... wrangler r2 bucket create <name>`. Put the D1 IDs in `api/wrangler.jsonc` under
   `env.staging` / `env.production`.
3. **Secrets:** `make secret env=staging name=SETUP_TOKEN` and the same with `env=production` (a long
   random value of your own; it unlocks `/setup`).
4. **First deploy:** `make migrate-remote env=staging`, `make deploy env=staging`, and the same with
   `env=production`. Then open `/setup` on each target and create the admin account with that token.
5. **Catalog:** `make catalog env=staging` and `make catalog env=production` (again after each game patch).
6. **Custom domains:** dashboard -> Workers & Pages -> each Worker -> Settings -> Domains & Routes ->
   Add -> Custom domain.
7. **GitHub:** repository secrets `CLOUDFLARE_API_TOKEN` (the CI token) and `CLOUDFLARE_ACCOUNT_ID`;
   create the `staging` branch from `main`.

## Credits

Data and images: [PalSphere](https://palsphere.app). Palworld (c) Pocketpair, Inc. Unofficial fan site,
not affiliated with or endorsed by Pocketpair.

## Docs

- `CLAUDE.md`: conventions and how context is loaded.
- `docs/steering/`: product, stack and limits, data sources, domain, repo structure, commands, decisions.
- `docs/phases/`: phase format (no phase yet).
