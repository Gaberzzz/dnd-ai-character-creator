# Data Model: CI Merge Gate

This feature stores no runtime data. Its entities are the spec's Key Entities, each listed with
the rules that make it valid.

## Check (`ci`)

One GitHub Actions run of `.github/workflows/ci.yml`, for one commit.

| Field | Value | From |
| ----- | ----- | ---- |
| Name | `ci` (both the workflow and the job), the name branch protection requires | FR-012, R11 |
| Triggers | `pull_request` into `master`, `push` to `master` | FR-012, R2 |
| Permissions | `contents: read` only | FR-015 |
| Secrets | none | FR-015 |
| Time limit | 20 minutes | FR-016 |
| Concurrency | group `ci-<ref>`, cancel in progress | FR-016 |
| Steps | install (`--frozen-lockfile`), then typecheck, lint, format:check, test, build, build:obr, audit | FR-013, FR-014, R10 |
| Result | pass or fail, for each commit; the first failing step stops the run | FR-014 |

**State transitions**: queued → running → passed or failed. It becomes cancelled if a newer push
to the same ref arrives. Only `passed` on the latest commit of the pull request allows a merge.

## Merge rule (branch protection on `master`)

| Setting | Value | From |
| ------- | ----- | ---- |
| Require a pull request | on, 0 approvals | FR-020, R11 |
| Required status check | `ci` | FR-020 |
| Branch must be up to date | on | FR-020 |
| Allow bypassing | off (admins included) | FR-020, SC-003 |
| Force pushes, deletion | off | R11 |

It's set by hand. It is checked by the test pull requests in [quickstart.md](./quickstart.md).

## Test suite (`tests/`)

| File | Covers | Fixed data |
| ---- | ------ | ---------- |
| `characterMigration.test.ts` | FR-005 | current-shape character; old single-class character (`class`, `level: "3"`); character with no class |
| `diceRoller.test.ts` | FR-006 | stubbed `Math.random`; valid and invalid formulas (R7) |
| `pdfFieldMapping.test.ts` | FR-007 | one sample `CharacterData`, single-class and multiclass |
| `api.rolls.test.ts` | FR-008, FR-009 | valid roll; rolls missing `id`, `timestamp` or `total`; `nope`; `null` |
| `api.character.test.ts` | FR-010 | form data with no key and with a blank key |

**Rules**: tests make no network calls (`fetch` is spied on, never real), stub the random
source, and reset the roll store between tests (FR-011, R6). Test files are type checked by
`pnpm typecheck`.

## Shared roll submission (validation tightened)

The body of `POST /api/rolls`. Its shape doesn't change (see [contracts](./contracts/)).

| Rule | Result if broken |
| ---- | ---------------- |
| Body is valid JSON | 400 `{ "error": "Invalid roll data" }` (new; it was 500) |
| Body is a JSON object (not `null`, an array or a primitive) | 400, same body (new; it was 500) |
| `id` is set, `timestamp` is set, `total` is not `undefined` | 400, same body (unchanged) |
| `characterName` missing | set to `"Unknown"` (unchanged) |

## Audit exception

Stored as entries in `pnpm.auditConfig.ignoreCves` in the root `package.json`. Each entry must
have a pull request that names the advisory, explains why it doesn't apply, and gives a date to
look at it again (FR-019, R9). There are none on day one.
