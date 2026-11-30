---
title: Roadmap and status
description: What is built (foundations, catalog, images, React SPA shell, accounts with invites, requests and admin queue), what is next (first deploy, admin extras) in order, which open decisions each step needs, and the pending one-time setup (staging branch, GitHub secrets, domains, first catalog load on staging/production).
when: Always. Read at the start of a session to know where the work stands and what comes next.
inclusion: always
---

# Roadmap and status

Last updated 2026-11-29. Update this file whenever a step is done or the order changes.

## Done (branch `feature/pal-catalog`, not deployed yet; requests not committed yet)
| Step | What exists | Docs |
|---|---|---|
| Foundations | Docker + make, CI/deploy workflows, wrangler targets (D1 `DB`, R2 `IMAGES`), `/health`, `/api/v1`, error envelope, Zod validation, ids, dates, per-request Drizzle client in `c.var.db`, `make fix` | `tech.md`, `structure.md`, `commands.md` |
| Catalog | `meta`, `pals` (288 breedable), `passives` (110) tables and migration `0000_add_catalog`; `make catalog env=<target>` loads them by hand from palsphere-data (no cron) | `data-sources.md`, D19 |
| Images | `GET /img/pals/:codename`, `/img/elements/:element`, `/img/placeholder.svg`; downloaded from palsphere once and cached in R2 | `data-sources.md` (Images), D14 |
| Web SPA shell | `web/` workspace (React, React Router, Tailwind) served as the Worker's static assets; layout, footer attribution, 404, home page showing whether the API answers; Vite with hot reload in the dev container; `make up` runs in the background. Visual design still to be reworked | D21, `structure.md` (Web) |
| Accounts | `users`, `invites`, `sessions` and migration `0001_add_accounts`; `/setup` (first admin, `SETUP_TOKEN` secret), login, register with a single-use invite link, logout, `GET /api/v1/me`; `/admin/invites` to create, list and revoke invites; `make secret env=<target> name=X`; minimal screens | D20, `domain.md` (Users and auth) |
| Requests and admin queue | `requests`, `request_passives`, migrations `0002_add_requests` and `0003_add_active_limit_triggers` (5-unfinished limit); catalog endpoints; create, edit while pending, my requests, cancel; admin queue with status and user filters and one-click moves | D22, D23, `domain.md` (Requests) |

Verified locally by the author: `make ci` green, `make catalog env=local` loaded 288 Pals and 110 passives,
images served through `make up`; SPA shell: `make ci` green (web at 100% with v8 coverage), seen working on `make up`; accounts: `make ci` green, setup, invite, register, reuse refused and logout checked by hand on `make up`; requests: `make ci` green, create, edit, start, complete and the limit checked by hand.

## Pending one-time setup (author)
- [x] D1 databases and R2 buckets created; IDs in `api/wrangler.jsonc`.
- [ ] `staging` branch created from `main` and pushed (no `origin/staging` yet).
- [ ] GitHub secrets `CLOUDFLARE_API_TOKEN` (CI token with Workers Scripts, D1 and R2 edit) and
      `CLOUDFLARE_ACCOUNT_ID`.
- [ ] `make secret env=staging name=SETUP_TOKEN` and the same for production, then `/setup` on each
      target after its first deploy.
- [ ] PR `feature/pal-catalog` -> `staging`, then `make catalog env=staging`; later -> `main`, then
      `make catalog env=production` (README, Workflow).
- [ ] Custom domains in the dashboard (`palrequest-stg.jfknight.dev`, `palrequest.jfknight.dev`); confirm
      them first (open question in `decisions.md`).

## Next, in order
1. **First deploy** to staging and production (the one-time setup above).
2. **Admin extras:** data version (`meta`) on an admin page; PalBreed link per request (URL format
   still unchecked); visual design.

Each step: plan agreed in chat, then code with tests at 100% (D18); the author runs `make fix` and
`make ci` and pastes the output.
