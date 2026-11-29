---
title: Game data and image sources
description: Where Pal, passive and image data come from (palsphere-data and palsphere.app assets), the real shape of the files as checked on 2026-11-29 (manifest revision, species and passive fields, codename casing, availability values, no inheritable flag, no Spanish), license, the sync flow and its Free plan risks, the R2 image cache, and the fallback sources.
when: When touching the data sync, the pals or passives tables, request validation of passives, images, attribution, or when the upstream data looks different from what is described here.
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
`GET /img/elements/:element`:
1. Validate the parameter (`^[a-z0-9_]+$`).
2. Object `pals/{codename}.webp` in R2 -> serve it with a long `Cache-Control`.
3. Otherwise fetch it from palsphere (generic, identifiable User-Agent), store it in R2, serve it.
4. On failure, redirect to the placeholder without storing anything, so it is retried later.

Rules: the frontend never hotlinks palsphere; every image is downloaded from palsphere once.
Total size is about 10 MB, well inside the R2 free tier.

## Sync (Cron Trigger, daily)
1. Fetch `manifest.json`, compare `revision` with `meta.data_version` in D1.
2. If it changed: fetch `species.json` and `skills.json`, normalise, upsert `pals` and `passives`. Never
   delete rows: mark the missing ones `active = 0` so old requests keep working. Update `meta`.
3. Preload images not yet in R2.
4. All or nothing (`db.batch`): if anything fails, current data stays untouched.
5. Admin endpoint to force a sync.

Free plan risks to solve in the design (`tech.md`):
- **CPU:** parsing `species.json` (1.3 MB) and `skills.json` (720 KB) may exceed 10 ms of CPU.
  Options: parse only what is needed, use `species.csv` (22 KB) for Pals, or let a GitHub Action
  normalise the data and load it into D1.
- **Subrequests:** preloading about 300 images in one invocation exceeds the 50 external subrequests
  limit. Spread it over several runs, or rely on the lazy cache of `/img`.

## Fallbacks (only if something is missing)
- GGarnize/palworld-knowledge (MIT): `data/passive-skills.json` with effects and availability flags.
- oMaN-Rod/palworld-save-pal (`data/json`, GPLv3): ids equal to the save file; useful for reading the palbox.
- palworld.wiki.gg (CC BY-SA 4.0): Cargo tables, only to verify.
- Images if palsphere changes its paths: icons from TheMysticTurtle/PalEdit or palworld-save-pal
  (in game they are usually named `T_<codename>_icon_normal`).
- Rejected: PalCalc (not updated to 1.x), PalBreed as a data source (no passives, no API), scraping paldb.cc.
