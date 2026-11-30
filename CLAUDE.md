# PalRequest

Private breeding-request site for a Palworld dedicated server group, on Cloudflare (Hono on Workers,
D1 with Drizzle, R2, React SPA served as static assets from the same Worker).

## Language conventions

| What | Language |
|---|---|
| Docs (`docs/`, this file, READMEs) | English |
| Requirements (EARS) | English keywords always: `WHEN`, `IF ... THEN`, `WHILE`, `WHERE`, `THE SYSTEM SHALL` |
| Docstrings / JSDoc | English, never mixed with Spanish in the same docstring. A docstring says *what* something does. |
| Code comments | **Spanish**, and only where the code does not explain itself: a comment says *why* (a decision, a trap, a surprising default, a non-obvious constraint, a workaround). Never restate what the code already says. |
| Identifiers, commit messages | English |
| UI text | English for now (D15) |
| Chat with the user | Spanish |

**Characters:** plain ASCII punctuation only, in files, commits, PRs and chat. No emojis, icons, long or
short typographic dashes, arrows, ellipsis, middle dots, box-drawing or check marks. Use `-`, `->`, `...`,
`>=`, `yes`/`no` instead. Accented letters in Spanish text are fine.

## Depth of an answer

If the question already has an answer, give it. Do not chain verification commands "for completeness"
when the result would not change the answer; mention an unverified nuance in one line ("I would check X
before Y") instead of chasing it.

## How to load context

Context lives in `docs/` split into small files. **Do not read everything.**
Every file starts with a frontmatter:

```yaml
---
title: Short name
description: What the file contains.
when: Situations in which it must be read.
inclusion: always | on-demand
status: draft | approved | in-progress | done   # phases only
---
```

At the start of a task:

1. Scan only the frontmatters with a single search, e.g.
   `Grep pattern="^(title|description|when|inclusion|status):" path="docs" output_mode="content"`
2. Fully read files with `inclusion: always` and those whose `when` applies to the task.
3. Leave the rest unopened unless the task requires them.

Every new file in `docs/` must carry this frontmatter. If a file's content changes, update its
`description` and `when` too.

## Docs layout

- `docs/steering/`: general project context (product, stack, data sources, domain, decisions).
  Stable and cross-phase. `roadmap.md` says what is done and what comes next; keep it current. `traps.md` lists known traps (false passes, local vs CI differences, tool
  quirks); read it when a result looks wrong, and add an entry whenever a new trap costs time.
- `docs/phases/NN-name/`: one folder per phase, with `requirements.md`, `design.md` and `tasks.md`
  (format in `docs/phases/README.md`). Only created when the user asks for a phase (D18). No phase exists yet.

## Code layout

API code is layered: `routes/` -> `schemas/`, `services/` -> `models/` (Drizzle) (D10). Layout, boundaries
and conventions (IDs, dates, errors, migrations) live in `docs/steering/structure.md`.

## Workflow

Phases are **opt-in** (D18). When the user plans a piece of work without asking for a phase, there are no
`requirements.md`, `design.md` or `tasks.md`: agree the plan in chat, then go straight to code. The
implementation rules of step 4 below (tests, 100% coverage, verification commands handed to the user,
git, commit message) apply either way, and a decision or trap found along the way still goes into
`docs/steering/`.

When the user asks for a phase:

1. **requirements.md**: write it, then **stop for user approval**.
2. **design.md**: write it, then **stop for user approval**.
3. **tasks.md**: write it with its waves, then **stop for user approval**.
4. **Implementation**: wave by wave in the order of the Waves block, ticking each task `[x]` when done
   and verifying the wave before the next one (without a phase: in the order agreed in chat, verifying
   each step before the next). **Claude never runs tests, lint, typecheck, Docker or
   make**: when a wave, checkpoint or step needs checking, Claude says so and hands over the exact commands,
   each in its own one-line `bash` block, using the `make` targets from `docs/steering/commands.md`
   rather than raw `docker compose` or `pnpm` lines, and no more commands than the check needs; the user
   runs them and pastes the output, and Claude fixes what fails before moving on. At a checkpoint,
   **stop for the user** before continuing. Every piece of code ships with tests and coverage must stay
   at **100%**. Git flow in `docs/steering/git-workflow.md`: branch from `main`, PR into `staging`, then
   a separate PR from the same branch into `main`; hotfixes go straight to `main`. Never commit to
   `staging` or `main`, and never merge `staging` into `main`.
   **Claude never runs git write commands** (add, commit, push, branch, checkout, merge, rebase, PRs):
   the user does all git work. When a task is done, Claude hands over only the commit message in the
   `docs/steering/commits.md` format (short line, blank line, long message on one line), without
   `Co-Authored-By` or any attribution, describing only the staged changes (`git diff --cached`).
   Claude does not list the add/commit/push/PR steps.
   Read-only commands (`status`, `log`, `diff`) are allowed.
   If something contradicts the design, flag it and update the doc before continuing with code.

When a file is approved its `status` becomes `approved`. A phase is `done` when all its tasks are ticked.
Any new decision that affects more than one phase is recorded in `docs/steering/decisions.md`.

## Sibling repo

`../roundtable` (same author, same Cloudflare account) is the reference for setup and conventions. When a
piece of tooling is missing here, mirror roundtable's version instead of inventing a new one.
