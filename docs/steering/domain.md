---
title: Domain model
description: Entities (pal, passive, user, invite, session, request), request statuses and which count as active, the 5-active limit and where it is enforced, passive rules per request, data versioning, and a draft of the schema adapted to the repo conventions.
when: When working on the schema, requests, statuses, passives validation, auth, invitations or the admin queue.
inclusion: on-demand
---

# Domain model

## Entities
```
pal (catalog)       passive (catalog)
   ^                    ^
   |                    | 0..4, distinct, ordered by slot
request -------- request_passive
   |
user (friend | admin) -- session
   |
invite (created by an admin, used once by a new friend)
meta (data_version, game_version, last_sync_at)
```

## Requests
| Status | Counts as active | Who sets it |
|---|---|---|
| `pending` | yes | created by a friend |
| `in_progress` | yes | admin |
| `ready` | no | admin |
| `delivered` | no | admin |
| `cancelled` | no | the friend (own request) or the admin |

Status values are English identifiers (D9); the UI shows them in English too (D15).

- **At most 5 active requests per user.** Checked in the service to answer a friendly error, and
  guaranteed by two database triggers (on insert, and on an update that reactivates a request).
- A request asks for one active Pal (the table only holds breedable ones), up to **4 passives**, never repeated
  (game rules: 0-4 passives, no duplicates), a gender preference (`male | female | any`) and a note.
- Which passives may be requested: open rule (`decisions.md`). The data has no "inheritable" flag.
- Every request stores the `data_version` it was created with.
- Catalog rows are never deleted: a Pal or passive that disappears upstream gets `active = 0`, so old
  requests still resolve.

## Users and auth
- Roles: `friend` (default) and `admin` (D20).
- First admin: a setup screen creates the first account as `admin`. It only works while the `users`
  table is empty and asks for the `SETUP_TOKEN` Worker secret, so nobody else can claim a fresh
  staging or production deploy before the author does.
- Invites: the admin creates them on `/admin/invites` and gets a link with a random token, shown only
  once. Valid 7 days, stored as the SHA-256 of the token. Registering with it (username + password)
  creates a `friend` and sets the invite's `used_at` in one batch. Single use is guaranteed by the
  database: `users.invite_id` is unique, so a second account for the same invite fails even in a race.
  An unused invite can be revoked (deleted); a used one stays as a record.
- Password hash with PBKDF2-SHA256 via WebCrypto, stored as `pbkdf2$sha256$<iterations>$<salt>$<hash>`.
  New hashes use 10k iterations (`PBKDF2_ITERATIONS`): the Free plan allows about 10 ms of CPU per
  request and 100k (the workerd maximum) could exceed it. Each hash keeps its own count, so the default
  can change without breaking old passwords.
- Session: 30 days, random token in the `session` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`,
  `Path=/`); only its SHA-256 is stored. Logout deletes the row.
- Usernames: 3 to 24 of `[A-Za-z0-9_-]`, unique ignoring case through `username_key` (lowercased); the
  typed casing is kept for display. Passwords: 8 to 128 characters.
- Login answers the same `401 invalid_credentials` for an unknown user and a wrong password.

## Schema draft
The draft from the project brief, adapted to the repo conventions (D9): UUIDv7 `TEXT` ids for users,
invites, sessions and requests; epoch ms `INTEGER` dates (`*_at`); English status values. Catalog tables
keep the upstream key (`pals.codename` lowercased, `passives.id` as is). The catalog tables (`meta`, `pals`,
`passives`) are built (`api/src/models/catalog.ts`), and so are the account tables (`api/src/models/accounts.ts`); the rest is decided when it is built.

| Table | Key | Notes |
|---|---|---|
| `meta` | `key` | `data_version`, `game_version`, `last_sync_at` |
| `pals` | `codename` | breedable Pals only (D19): `slug`, `name`, `paldeck_no`, `element1`, `element2` (both nullable), `combi_rank`, `innate_passive_ids` (JSON), `active`, `data_version`, `updated_at` |
| `passives` | `id` | `slug`, `name`, `description`, `rank` (-3..5), `availability` (JSON), `active`, `data_version`, `updated_at` |
| `users` | `id` | `username`, `username_key` (unique, lowercased), `password_hash`, `role`, `invite_id` (unique, nullable: only the setup admin has none), `created_at` |
| `invites` | `id` (token hash) | `created_by`, `used_at` (nullable), `expires_at`, `created_at`; who used it comes from `users.invite_id` |
| `sessions` | `id` (token hash) | `user_id` (cascade delete), `expires_at`, `created_at` |
| `requests` | `id` | `user_id`, `pal_codename`, `gender_pref`, `note`, `status`, `data_version`, `created_at`, `updated_at`; index `(user_id, status)` |
| `request_passives` | `(request_id, passive_id)` | `slot` 1..4, unique per request, cascade delete |
