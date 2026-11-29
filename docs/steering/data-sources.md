---
title: Game data and image sources
description: Where Pal, passive and image data come from (palsphere-data and palsphere.app assets), the real shape of the files as checked on 2026-11-29 (manifest revision, species and passive fields, codename casing, availability values, no inheritable flag, no Spanish), license, the manual catalog load and why it is not a cron, the R2 image cache, and the fallback sources.
when: When touching the catalog load, the pals or passives tables, request validation of passives, images, attribution, or when the upstream data looks different from what is described here.
inclusion: on-demand
---

# Game data and image sources

## Primary source: palsphere-data (D13)
- Repo: https://github.com/palsphere/palsphere-data, data from palsphere.app extracted from the game client.
- Also served at `https://palsphere.app/data/v1/<file>`; the repo is synced weekly by a bot after each patch.
- Contract `sphere-data/v1`: IDs and field names stable within v1.
- License: personal, educational, non-commercial use with credit and a link to https://palsphere.app.
  Game IP belongs to Pocketpair. See `product.md` for the footer.

Shape checked on 2026-11-29 (game 1.0.5, revision `2026-11-18T15:28:01.828Z`):

### `data/manifest.json`
- No `version` field. It has `revision` (ISO timestamp), `extractedAt`, `game.version` (`1.0.5`) and
  `datasets[]` with `recordCount`.
- **`data_version` = `revision`**: it changes on every re-extraction, even within the same game version.

### `data/species.json` -> `species[]` (333 records)
- Keys: `codename`, `tribeKey`, `slug`, `displayName`, `elements[]`, `zukanIndex` + `zukanIndexSuffix`
  (Paldeck number, e.g. `37` + `B`), `isInPaldeck`, `isPlayable`, `isBreedable`, `combiRank`, `rarity`,
  `genderRatio`, `innatePassives[]` (passive **names**, not ids), `variants[]`, `stats`, `workSuitability`,
  `activeSkills`, `partnerSkill`...
- 288 have `isBreedable = true` (the same 288 as `isInPaldeck`). Only those can be requested.
- `codename` is mixed case (`SakuraSaurus`, `TentacleTurtle_Ground`). Lowercased there are no
  collisions. Store it lowercased as the key.
- `slug` is `null` for non-Paldeck entries. `zukanIndex` is `-1` for them.
- Elements: `Dark, Leaf, Earth, Electricity, Normal, Water, Dragon, Fire, Ice`.

### `data/skills.json` -> `passiveSkills[]` (110 records)
- Separate from `activeSkills` (302) and `partnerSkills` (293), so there is no ambiguity.
- Key is **`id`** (e.g. `PAL_ALLAttack_up3`), not `codename`. Mixed case; store as is.
- Keys: `id`, `slug`, `name`, `description`, `rank` (-3..5), `worker`, `combat`, `legendary`,
  `categories[]`, `effects[]`, `pals[]`, `availability[]`.
- `availability`: `wild` (70), `worldTree` (7, rank 5), `mutation` (4), `rare` (1, Lucky), or **empty**
  (species-specific passives such as Legend, Lunker, Siren of the Void, Egg Layer, element emperors).
- **There is no "inheritable" flag.** Which passives a friend may request is an open rule (`decisions.md`).
- **No Spanish names** anywhere: English only (D15).
- `skills.csv` has no `rank`, so the JSON is required for passives.

## Images (D14)
palsphere.app serves its own assets (not an official API, just the paths its site uses):
- Pals: `https://palsphere.app/assets/pals-lg/{codename lowercased}.webp` (webp, about 30 KB). The
  original casing answers 404.
- Elements: `https://palsphere.app/assets/elements/{element lowercased}.png`. All 9 elements answer 200.

Self-filling cache in R2 (`IMAGES` binding), served by `GET /img/pals/:codename` and
`GET /img/elements/:element` (`api/src/services/images.ts`):
1. Validate the parameter: a lowercased codename (`^[a-z0-9_]+$`) or one of the 9 elements -> else `400`.
2. A Pal must exist in the `pals` table (active or not) -> else `404 pal_not_found`. Nobody can make
   the Worker download and store arbitrary files.
3. Object `pals/{codename}.webp` / `elements/{element}.png` in R2 -> serve it with
   `Cache-Control: public, max-age=31536000, immutable`.
4. Otherwise fetch it from palsphere (generic, identifiable User-Agent). Only a `200` with the expected
   content type (`image/webp`, `image/png`) is stored in R2 and served: palsphere answers a missing
   image with an HTML 404 page.
5. On any failure, `302` to `/img/placeholder.svg` with `Cache-Control: no-store` and nothing stored,
   so the next request retries. The placeholder is an inline SVG served by the Worker (no static
   assets yet), cached for a day.

Rules: the frontend never hotlinks palsphere; every image is downloaded from palsphere once.
Total size is about 10 MB, well inside the R2 free tier.

## Catalog load (manual, D19)
The game patches rarely, so there is no cron: the author runs `make catalog env=<local|staging|production>`
after a patch.

1. `scripts/catalog.ts` (Node, in the dev container) downloads `manifest.json`, `species.json` and
   `skills.json` from `https://palsphere.app/data/v1/`.
2. `src/sync/catalog.ts` validates them with Zod and normalises them. Only the 288 breedable Pals are
   kept (the other 45 are raid parts, bosses and unnamed entries); for them `name`, `slug` and the
   Paldeck number are always present. A breedable Pal missing one of them aborts the load.
3. It writes `api/.catalog/catalog.sql`: one upsert per Pal and passive (active, with the new
   `data_version`), then `active = 0` for rows of an older version (never deleted, so old requests
   keep resolving), then `meta`. Plus `pals.json` / `passives.json` to inspect.
4. `wrangler d1 execute --file` applies it to the target's D1.

The SQL is idempotent: if a load stops halfway, running it again fixes it. The tests apply the generated
SQL to the real schema, so a column mismatch with the models fails CI.

Measured on 2026-11-29 (Node in the dev container): parsing takes 11.6 ms for `species.json` (1.3 MB)
and 5.6 ms for `skills.json` (720 KB), plus 3 ms to normalise. That is twice the 10 ms of CPU of the
Free plan, which is why the Worker never does it.

Images are not preloaded: `/img` fills R2 on first use (a preload of about 300 images would also exceed
the 50 external subrequests of one invocation).

## Fallbacks (only if something is missing)
- GGarnize/palworld-knowledge (MIT): `data/passive-skills.json` with effects and availability flags.
- oMaN-Rod/palworld-save-pal (`data/json`, GPLv3): ids equal to the save file; useful for reading the palbox.
- palworld.wiki.gg (CC BY-SA 4.0): Cargo tables, only to verify.
- Images if palsphere changes its paths: icons from TheMysticTurtle/PalEdit or palworld-save-pal
  (in game they are usually named `T_<codename>_icon_normal`).
- Rejected: PalCalc (not updated to 1.x), PalBreed as a data source (no passives, no API), scraping paldb.cc.
