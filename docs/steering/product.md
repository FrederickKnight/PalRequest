---
title: Product
description: What PalRequest is, who uses it, initial scope (accounts, requests with up to 4 passives, 5 active per user, admin queue, game data loaded by hand after a patch, automatic images), attribution rules and what is out of scope.
when: Always. Base context for any task.
inclusion: always
---

# Product

## What it is
A private website for the friends playing on the author's Palworld dedicated server. The author (admin)
breeds Pals; friends ask for them through **requests**: one Pal with up to 4 desired passive skills. The
admin moves each request through its statuses until it is delivered.

Reference game version: **Palworld 1.0.x** (1.0 released 2026-07-10; mutations and World Tree passives
exist). Passive lists from before 1.0 are outdated.

## Users
- **Friends:** a small group with simple accounts. No public sign-up.
- **Admin:** the author. The first admin account is created on a one-time setup screen (D20).
- Not public, not monetised, not a SaaS.

## Initial scope
- Simple accounts for friends: username + password, registered with a single-use invite link (D20).
- New request: Pal search (portrait and elements), up to 4 distinct passives shown as chips coloured by
  rank, gender preference, free-text note. Shows "X/5 active".
- At most **5 active requests per user** (`pending` + `in_progress`); `completed` and `cancelled` do not
  count (D23).
- A friend can edit their request while it is still `pending`.
- My requests: list with status; a friend can cancel their own request.
- Admin queue: every request, filterable by status and user, one-click status change (start, complete), a link per request to
  open the Pal in PalBreed (the admin's planning tool).
- Admin: invitations and the active data version.
- After a game patch the admin reloads Pals and passives with one command (`make catalog`, D19);
  images fill themselves on first use (`data-sources.md`).
- English only for now (D15).

## Attribution (required by the data license)
Footer: "Data and images: PalSphere (palsphere.app). Palworld (c) Pocketpair. Unofficial fan site, not
affiliated." with a link to https://palsphere.app. The site is never monetised.

## Out of scope (for now)
- Reading the server save (palworld-save-tools / palworld-save-pal) to mark requests `ready` when the Pal
  shows up in the palbox.
- Discord notifications (webhook) on status changes.
- Suggested breeding tree or path using `combiRank` + unique combinations.
- Spanish names.
