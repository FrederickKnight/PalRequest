---
title: Commit messages
description: Commit message format (type[scope]:short message, blank line, long message on one line; no trailers), allowed types and scopes, and examples.
when: When asked for a commit message, or before creating any commit.
inclusion: on-demand
---

# Commit messages

The author runs every git command. Claude only writes the message, ready to paste, and bases it only on
what is **staged** on the current branch (`git diff --cached`), using the session context just to explain
the why. Unstaged or untracked changes are never described. If nothing is staged, there is no message.

## When Claude is asked for a commit message
1. Read only what is staged on the current branch: `git diff --cached --stat`, then `git diff --cached`.
   Read-only git commands only, and no more than these two unless they are not enough.
2. Check that the **type** and **scope** cover every staged file, not just the main one (e.g. docs plus
   Makefile plus env templates is `repo`, not a phase scope).
3. Check the short line against the length limit, the long message is a single brief line, and there
   are no double spaces or stray whitespace anywhere.
4. Reply with the message in a code block and **nothing else**: no intro, no notes, no git steps.

## Format
Exactly three lines: the short message on one line, a blank line, and the long message on **one single
line** (never wrapped, no lists).
```
<type>[<scope>]:<short message>

<long message in one line>
```

- **type**: one of the types below.
- **scope**: the part of the repo the change touches, in square brackets (see Scopes).
- **short message**: English, imperative mood ("add", not "added"), lowercase start, no trailing period.
  Aim for 50 characters for the whole first line; hard limit 72 (GitHub truncates beyond it).
- **long message**: English, one line. Explains **what** changed and **why**, not how. It references
  requirements when relevant (e.g. `Requirements: R9.3`).
- No `Co-Authored-By` or other attribution trailers.

## Types
| Type | Use |
|---|---|
| `feature` | New functionality |
| `fix` | Bug fix |
| `refactor` | Code change with no behaviour change |
| `perf` | Performance improvement |
| `style` | Formatting only (whitespace, commas), no code change |
| `test` | Tests only |
| `docs` | Documentation only (`docs/`, READMEs, CLAUDE.md) |
| `chore` | Tooling, config, dependencies, repo housekeeping |
| `ci` | GitHub Actions, Docker CI stack |

## Scopes
`api`, `web`, `sync`, `db` (migrations), `docker`, `make`, `ci`, `docs`, or a phase (`01-requests`...)
when the change is only about that phase's docs, or `repo` when the staged changes span several of these
areas (e.g. the initial setup). The scope must cover **every** staged file: use the narrowest one that
does; if none fits except `repo`, consider splitting the commit.

## Examples
```
feature[api]:add health endpoint with deployed version

Expose GET /health returning 200 and the version injected at deploy time, so deploys can be verified without calling business routes. Requirements: R1.2
```

```
docs[01-requests]:add configuration and secrets requirements

Define where Worker secrets, non-secret vars and Compose/CLI settings live, and keep tests free of real secrets (D5).
```

Branch names use the same types (see `git-workflow.md`).
