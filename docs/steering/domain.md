---
title: Domain model
description: Entities (pal, passive, user, invite, session, request), request statuses and which count as active, the 5-active limit and where it is enforced, passive rules per request, data versioning, and a draft of the schema adapted to the repo conventions.
when: When working on the schema, requests, statuses, passives validation, auth, invitations or the admin queue.
inclusion: on-demand
---

# Domain model

## Entities
```
pal (synced)        passive (synced)
   ^                    ^
   |                    | 0..4, distinct, ordered by slot
request -------- request_passive
   |
user (friend | admin) -- session
   |
invite (created by an admin, used once by a new friend)
meta (data_version, last_sync_at)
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
- A request asks for one **breedable** Pal (`isBreedable`), up to **4 passives**, never repeated
  (game rules: 0-4 passives, no duplicates), a gender preference (`male | female | any`) and a note.
- Which passives may be requested: open rule (`decisions.md`). The data has no "inheritable" flag.
- Every request stores the `data_version` it was created with.
- Synced rows are never deleted: a Pal or passive that disappears upstream gets `active = 0`, so old
  requests still resolve.

## Users and auth
- Roles: `friend` (default) and `admin`. The first admin is created by a script.
- Default proposal: the admin creates an invitation code -> the friend picks username + password.
  Password hash with PBKDF2 via WebCrypto (bcrypt is heavy on Workers). Session in an `httpOnly`,
  `Secure`, `SameSite=Lax` cookie; only the token hash is stored. Alternative: Discord OAuth. Still open.
- Usernames are case-insensitive and unique.

## Schema draft
The draft from the project brief, adapted to the repo conventions (D9): UUIDv7 `TEXT` ids for users,
invites, sessions and requests; epoch ms `INTEGER` dates (`*_at`); English status values. Synced tables
keep the upstream key (`pals.codename` lowercased, `passives.id` as is). The final schema is decided in
the phase that builds it.

| Table | Key | Notes |
|---|---|---|
| `meta` | `key` | `data_version`, `last_sync_at` |
| `pals` | `codename` | `paldeck_no`, `name`, `element1`, `element2`, `breedable`, `active`, `data_version` |
| `passives` | `id` | `name`, `rank` (-3..5), `description`, `availability`, `active`, `data_version` |
| `users` | `id` | `username` (unique, `COLLATE NOCASE`), `password_hash`, `role`, `created_at` |
| `invites` | `code` | `created_by`, `used_by`, `expires_at` |
| `sessions` | `id` (token hash) | `user_id`, `expires_at` |
| `requests` | `id` | `user_id`, `pal_codename`, `gender_pref`, `note`, `status`, `data_version`, `created_at`, `updated_at`; index `(user_id, status)` |
| `request_passives` | `(request_id, passive_id)` | `slot` 1..4, unique per request, cascade delete |
