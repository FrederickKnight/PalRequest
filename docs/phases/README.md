---
title: Phases (index)
description: How each phase folder is organised, the template for its three files, the optional Notes section of tasks.md, the checks before asking for approval (requirement references, EARS, language), and the waves/checkpoints JSON block that ends every tasks.md.
when: When creating a new phase or its files, writing or reviewing a requirements, design or tasks file before approval, or deciding what to implement next within a phase.
inclusion: on-demand
---

# Phases

Phases are opt-in (D18): a folder here exists only when the user asked for a phase. Work planned without
one goes straight to code (`CLAUDE.md`, Workflow).

Each roadmap phase (`docs/steering/roadmap.md`) has its own `NN-name/` folder with:

| File | Content | Approved before |
|---|---|---|
| `requirements.md` | User stories and EARS acceptance criteria in English (`WHEN ... THE SYSTEM SHALL ...`), numbered `R1.1` | the design |
| `design.md` | Schema, endpoints, flows and diagrams, referencing `R*` | the tasks |
| `tasks.md` | Checklist `- [ ] 1.1 ...` with `_Requirements: R1.1_ _Wave: W1_`, ending with a `## Waves` JSON block | implementation |

EARS patterns:
- Ubiquitous: `THE SYSTEM SHALL ...`
- Event-driven: `WHEN <trigger> THE SYSTEM SHALL ...`
- Unwanted behaviour: `IF <condition> THEN THE SYSTEM SHALL ...`
- State-driven: `WHILE <state> THE SYSTEM SHALL ...`
- Optional feature: `WHERE <feature is enabled> THE SYSTEM SHALL ...`

Each requirements file ends with **Open questions** (to validate) and **Worth documenting**.

A `tasks.md` may carry a `## Notes` section right before `## Waves` for what is specific to that plan:
tech debt taken on, what is left out of scope, traps and plan-level decisions. It never repeats code
conventions (language, comments, formatting): those live in `CLAUDE.md` and `docs/steering/`.

## Before asking for approval
- Every `R*` cited in `design.md` and every `_Requirements:_` in `tasks.md` points to a criterion that
  really exists in the same phase's `requirements.md`. If something is not covered, the requirement is
  missing or the task is out of scope: never invent a number.
- Every acceptance criterion follows one of the EARS patterns above.
- No sentence mixes English and Spanish.
- In `tasks.md`, every task is in exactly one wave and its `_Wave:_` tag matches the JSON block.

## Waves
Each `tasks.md` ends with a `## Waves` section holding one fenced `json` block. Implementation follows
the waves in order, not the checklist order (D12).

- **Wave:** tasks that belong together and can be verified together once all of them are done. Every
  task appears in exactly one wave and carries it next to its requirements (`_Wave: W1_`); the tag and
  the JSON block must agree. `verify` says how the wave is checked before moving on.
- **Checkpoint:** a stop after a wave, covering it and the waves before it since the previous
  checkpoint. The author runs its `verify` criteria and reports the output; Claude never runs tests,
  lint, typecheck, Docker or make. Nothing starts until the checkpoint passes.
- `verify` is written so it can be handed over as commands: say what to run and what a pass looks like.
  At the end of each wave Claude gives the author the exact commands, each in its own one-line `bash`
  block, and waits for the result.
  Waves with nothing to test (docs, one-time manual setup) need no checkpoint.
- Tasks marked **(author)** go in the wave whose checkpoint depends on them.

Shape (indented so it is not mistaken for a real block):
```json
  {
    "waves": [
      {
        "id": "W1",
        "name": "Short name",
        "tasks": ["1.1", "1.2"],
        "verify": "How this wave is checked once its tasks are done"
      }
    ],
    "checkpoints": [
      {
        "id": "C1",
        "after": "W1",
        "covers": ["W1"],
        "verify": ["Criterion checked at the stop", "..."]
      }
    ]
  }
```

Frontmatter for each file (indented here so the `CLAUDE.md` scan does not pick it up as real):
```yaml
  ---
  title: 00 - Requirements
  description: ...
  when: When working on phase 00.
  inclusion: on-demand
  status: draft
  ---
```
