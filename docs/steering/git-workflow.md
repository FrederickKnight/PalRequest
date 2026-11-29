---
title: Git workflow
description: Branch model (main, staging, feature and hotfix branches), the author's git aliases (sm, sc, bd, rc, rcm) and their guards, branch naming, merge strategy per target branch (merge commit into staging, squash into main after rebasing), the disposable wrapper branch for conflicts with staging, hotfix flow and PR rules.
when: When creating, deleting or recreating a branch, when the git aliases come up, opening or merging a PR, resolving conflicts with staging, handling a production hotfix, or deciding how a change reaches staging and production.
inclusion: on-demand
---

# Git workflow

The author runs every git command. Claude never runs git write commands (see `CLAUDE.md`).

## Branches (D3)
| Branch | Deploys to | Receives |
|---|---|---|
| `main` | production | squash merges from feature branches, hotfixes |
| `staging` | staging | merge commits from feature branches, syncs from `main` after a hotfix |
| `<type>/<description>` | nothing | work in progress |

- Every branch starts from `main`, never from `staging`.
- `staging` is never merged into `main`: it may hold experiments that never reach production.

## Author aliases
Global aliases in the author's `~/.gitconfig` (shell functions taking the branch as `$1`). Claude
never runs them; they are listed so the steps below can refer to them.

| Alias | What it does |
|---|---|
| `sm <branch>` | Creates a branch from an up-to-date `origin/main`. |
| `sc <branch>` | Creates a branch from the current HEAD. |
| `bd <branch>` | Deletes the branch locally and on origin. |
| `rc <branch>` | `bd` then `sc`: deletes the branch (local and origin) and recreates it from the current HEAD. |
| `rcm <branch>` | `bd` then `sm`: deletes the branch (local and origin) and recreates it from `origin/main`. |

Definitions (as in `~/.gitconfig`):
```
[alias]
  sm = "!f() { git fetch origin && git switch -c \"$1\" --no-track origin/main; }; f"
  sc = "!f() { [ -n \"$1\" ] || { echo \"uso: git sc <rama>\"; return 1; }; git switch -c \"$1\"; }; f"
  bd = "!f() { b=\"$1\"; [ -n \"$b\" ] || { echo \"uso: git bd <rama>\"; return 1; }; case \"$b\" in main|master) echo \"main no se borra\"; return 1;; esac; [ \"$(git branch --show-current)\" != \"$b\" ] || { echo \"estás en $b, cámbiate primero\"; return 1; }; git branch -D \"$b\" 2>/dev/null || echo \"($b no existía en local)\"; git push origin --delete \"$b\" 2>/dev/null || echo \"($b no existía en origin)\"; }; f"
  rc = "!f() { git bd \"$1\" && git sc \"$1\"; }; f"
  rcm = "!f() { git bd \"$1\" && git sm \"$1\"; }; f"
```

- Guards: `sc` and `bd` refuse to run without a branch name; `bd` refuses `main`/`master` and the
  branch you are standing on (switch away first). When a guard trips, `rc`/`rcm` stop before creating
  anything.
- `bd` tolerates a branch that only exists on one side: it reports the missing side and goes on. So
  `rc` and `rcm` also work the first time, when the branch does not exist yet.
- None of them commits or resolves merges; they only manage branches.

## Branch naming
`<type>/<short-kebab-description>`, e.g. `feature/flag-crud`, `fix/etag-mismatch`, `chore/foundations`.
Types match `commits.md`, plus `hotfix` for urgent production fixes.

## Normal flow
1. Branch from `main` (`git sm <branch>`).
2. PR into `staging`; merge with **"Create a merge commit"** (keeps the branch's full history for
   debugging on staging). Staging deploys.
3. Rebase the branch on `origin/main`, then open a second PR from the same branch into `main`; merge
   with **"Squash and merge"** so `main` stays linear, one commit per unit of work. Production deploys.

## Conflicts with staging
If the PR into `staging` has conflicts, never merge or pull `staging` into the work branch: it would
drag commits that may never reach production into the later PR into `main`. Resolve them in a
disposable wrapper branch instead:

- `<branch>` stays the only branch that is edited and committed; the PR into `main` comes from it.
- `<branch>-staging` is the wrapper for the PR into `staging`. It is never edited by hand: standing on
  `<branch>`, `git rc <branch>-staging` recreates it, then `git fetch origin` and
  `git merge origin/staging` bring staging in, conflicts are resolved there and it is pushed with
  `git push -u origin <branch>-staging`. `git rc` also works the first time, when the wrapper does
  not exist yet.
- Recreate it whenever `<branch>` changes. If its PR is already under review, do not delete it (that
  closes the PR): merge `<branch>` into it instead.

## Hotfix flow
1. Branch `hotfix/<description>` from `main`.
2. PR directly into `main` (skips `staging`), squash and merge. Production deploys.
3. Bring `staging` back in line with a PR from `main` into `staging` (or a cherry-pick of the hotfix
   commit). This is the only direction in which `main` and `staging` are merged.

## PR rules
- Both `lint` and `test` checks green (D11).
- Small and focused: one task (or a few tightly related ones) per PR; around 400 changed lines at most,
  excluding generated files.
- The squash commit message into `main` follows `commits.md`.
- Delete the branch by hand after its merge into `main`. GitHub's "Automatically delete head branches"
  stays off: it would delete the branch after the `staging` merge, before its PR into `main`.
