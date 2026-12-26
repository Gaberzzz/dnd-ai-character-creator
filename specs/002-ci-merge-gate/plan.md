# Implementation Plan: CI Merge Gate

**Branch**: `claude/speckit-specify-step-2-c7189b` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-ci-merge-gate/spec.md`

## Summary

Add lint, format and test commands. Add a first set of tests for the five areas that break
quietly. Add one GitHub Actions job named `ci` that runs every check on each pull request into
`master`. Then protect `master` so that only a green pull request can merge.

The setup copies Tubigan's (see [research.md](./research.md) R1), changing the branch name,
adding a format check, and leaving out Tubigan's money rule.

The trial run on `master` found:

- **Lint**: 67 errors in 19 files (44 of them `no-explicit-any`), all fixed in code (R3).
- **Formatting**: 48 files would be reformatted, done as one separate commit (R4).
- **Tests**: Vitest runs against route actions and utilities directly, with no server (R5).
- **`/api/rolls`**: it answers 500 to a body that isn't valid JSON, or to `null`. It is fixed to
  answer 400 (R8).
- **Audit**: it already passes at the high level (R9).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22 (`.nvmrc`).

**Primary Dependencies**: React Router 7 (SSR), React 19, Vite 6. New dev dependencies, at the
same majors as Tubigan:

- `eslint@^9`, `@eslint/js@^9` and `typescript-eslint@^8`;
- `prettier@^3`;
- `vitest@^4`.

**Package manager**: pnpm 9.15.9 workspace (root and `owlbear-extension`). The tools are added
at the root only.

**Storage**: N/A. The in-memory roll store is unchanged; tests reset it between cases.

**Testing**: Vitest 4 in `node` mode, with its own `vitest.config.ts` (only the `~/` path
alias). Tests live in a top-level `tests/` folder.

**Target Platform**:

- GitHub Actions `ubuntu-latest` for CI.
- Developer machines on Linux, Windows and macOS for the local commands.

**Project Type**: Web app (a React Router full-stack app) plus an Owlbear Rodeo extension
package.

**Performance Goals**: The `ci` check finishes in under 10 minutes (SC-002). The test suite
runs in seconds.

**Constraints**:

- No secrets, no deploys, and read-only access in CI (FR-015).
- No lint rules switched off without a written reason (FR-003).
- No network calls or randomness in tests (FR-011).
- The `/api/rolls` response shape doesn't change.

**Scale/Scope**:

- About 19 source files get lint fixes.
- About 48 files are reformatted.
- 5 test files.
- 1 workflow file.
- 3 config files (`eslint.config.js`, `.prettierrc`, `.prettierignore`) plus
  `vitest.config.ts`.
- 1 small route fix.
- README changes.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template. As in Step 1, this plan checks
against the production plan's **Rules for every step**:

| Rule | This feature | Status |
| ---- | ------------ | ------ |
| No secrets in source | The workflow uses no secrets; nothing is committed that holds a key | Pass |
| OpenRouter key never reaches the browser | No change to key handling. The test proves that a missing key gives 400 with no outgoing call | Pass |
| Stay on the free plan | GitHub Actions is free for public repos; no other services | Pass |
| Every change goes through a PR | This feature is what enforces it: branch protection with no bypass | Pass |
| Logs never hold prompts, characters or keys | No logging added. Tests don't print secrets (there are none) | Pass |
| Production address is permanent | Not touched (Step 3) | N/A |
| Keep it simple | One CI job, Tubigan's configs, no coverage tooling, no UI tests, no deploys from CI | Pass |

**Post-design re-check**: still passes. Phase 1 adds only dev dependencies, config, tests and a
400 in place of a 500. It adds no runtime dependencies, services or secrets.

## Project Structure

### Documentation (this feature)

```text
specs/002-ci-merge-gate/
├── plan.md              # This file
├── research.md          # Phase 0: R1–R12
├── data-model.md        # Phase 1: check, merge rule, test suite, roll validation
├── quickstart.md        # Phase 1: validation steps, including the test pull requests
├── contracts/
│   ├── check-commands.md   # pnpm scripts and their order
│   └── api-rolls.md        # /api/rolls and /api/character answers under test
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
.github/
└── workflows/
    └── ci.yml                 # new: job `ci` (R1, R2, R10, R12)
eslint.config.js               # new: Tubigan's config without the money rule (R1)
.prettierrc                    # new: Tubigan's (R1)
.prettierignore                # new (R4)
vitest.config.ts               # new (R5)
package.json                   # scripts: lint, format, format:check, test, audit, check; dev deps
README.md                      # "Checks" section: commands, one-liner, branch protection, audit exceptions
app/
├── routes/
│   ├── api.rolls.tsx          # 400 on invalid JSON or a non-object body (R8)
│   └── api.character.tsx      # lint fixes only
├── utils/                     # lint fixes (dnd5e-api, diceRoller, pdfFieldMapping, characterMigration)
├── hooks/                     # lint fixes
└── components/                # lint fixes
tests/
├── characterMigration.test.ts
├── diceRoller.test.ts
├── pdfFieldMapping.test.ts
├── api.rolls.test.ts
└── api.character.test.ts
owlbear-extension/             # reformatted only; no lint errors today
```

**Structure Decision**: Keep the existing single app plus the extension workspace. Tests go in a
top-level `tests/` folder, so React Router's file-based routes never see test files (R5).

## Delivery order

Each step is its own commit, so review stays readable:

1. **Tooling**: add the dev dependencies, configs and scripts.
2. **Format**: run `pnpm format`, and nothing else.
3. **Lint**: fix the lint errors until `pnpm lint` is clean.
4. **Roll checks**: the `/api/rolls` fix, and its tests.
5. **Tests**: the other four test files.
6. **CI**: add `ci.yml` and the README "Checks" section.

After the pull request has run `ci` once, the owner sets branch protection by hand
([quickstart.md](./quickstart.md) §5), then runs the test pull requests (§6, §7).

## Complexity Tracking

No violations to justify.
