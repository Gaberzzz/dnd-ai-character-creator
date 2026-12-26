# Research: CI Merge Gate

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-25

Every finding below was checked in a scratch copy of `master` at `dff2e09`, with Node 22.23 and
pnpm 9.15.9. Tubigan's files were read from its local checkout at commit `d3a4b72`.

## R1. What Tubigan's setup actually is

**Decision**: Copy Tubigan's setup and change only what this repo needs.

- **`eslint.config.js`**: flat config with `tseslint.config(...)`, `js.configs.recommended` and
  `...tseslint.configs.recommended`, plus an `ignores` block. Drop Tubigan's money rule, which
  only applies to Tubigan.
- **`.prettierrc`**: `{ "singleQuote": true, "printWidth": 100, "trailingComma": "all" }`.
- **`.prettierignore`**: Tubigan's list, plus this repo's generated folders (see R4).
- **Root scripts**: `"lint": "eslint ."`, `"format": "prettier --write ."` and
  `"audit": "pnpm audit --prod --audit-level high"`.
- **`ci.yml`**: one job named `ci` on `ubuntu-latest`, with `timeout-minutes: 20`,
  `permissions: contents: read` and `concurrency: { group: ci-${{ github.ref }},
  cancel-in-progress: true }`. Its steps are `actions/checkout@v4`, `pnpm/action-setup@v4`
  (version from `packageManager`), `actions/setup-node@v4` with `node-version-file: .nvmrc` and
  `cache: pnpm`, then `pnpm install --frozen-lockfile` and the checks.
- **README**: Tubigan's README has a "Checks" section with one `&&` chain.

**Rationale**: The production plan says to copy Tubigan, and its setup already meets FR-012 to
FR-016 as it stands.

**Alternatives considered**: Type-aware linting (`recommendedTypeChecked`) finds more problems,
but Tubigan doesn't use it, it's slower, and it would add many more errors to fix in this step.
FR-001 says "code problems", which the plain `recommended` set covers. It can be turned on
later.

## R2. Branch and trigger names

**Decision**: Trigger on `pull_request` and `push` for `master`, not Tubigan's `main`.

**Rationale**: This repo's default branch is `master` (FR-012).

## R3. How many lint problems exist today

**Decision**: Fix all of them in code. Allow no blanket disables.

Tubigan's config on this repo reports **67 errors in 19 files**, and none in the Owlbear
extension:

| Rule | Count | Fix |
| ---- | ----- | --- |
| `@typescript-eslint/no-explicit-any` | 44 | Replace with real types, or `unknown` plus a narrowing check |
| `@typescript-eslint/no-unused-vars` | 8 | Delete the unused names |
| `no-case-declarations` | 5 | Wrap each `case` body in braces |
| `prefer-const` | 5 | Change to `const` (`eslint --fix`) |
| `no-useless-escape` | 2 | Remove the extra `\` |
| `no-unused-expressions`, `no-useless-catch`, `no-empty` | 1 each | Small edits |

Most are in `app/routes/api.character.tsx` (18), `app/utils/dnd5e-api.ts` (10) and
`app/utils/diceRoller.ts` (6).

**Rationale**: FR-003 and the spec's edge cases rule out turning rules off. Most `any`s sit at
JSON boundaries: OpenRouter replies, D&D 5e API replies and old saved characters.
`migrateCharacterData(data: any)` becomes `(data: unknown)` with narrowing. That keeps the type
check strict and gives the migration tests a clear input type.

**Alternatives considered**: Downgrading `no-explicit-any` to a warning gets to green faster,
but the spec forbids hiding problems. A file-level disable comment on `api.character.tsx` was
rejected for the same reason.

## R4. Formatting

**Decision**: Run `prettier --write .` once as its own commit, then add `pnpm format:check`
(`prettier --check .`) and run it in CI.

- **Today**: 48 files would change.
- **Ignored, beyond Tubigan's list**: `build/`, `.react-router/`, `public/obr/`,
  `public/*.pdf`, `pnpm-lock.yaml`, `specs/`, `.specify/` and `.claude/`.
- **ESLint `ignores`**: `**/node_modules/**`, `**/build/**`, `**/dist/**`, `.react-router/**`,
  `public/obr/**`, `.claude/**`, `.specify/**` and `specs/**`.

**Rationale**: Tubigan doesn't run a format check in CI, but the spec adds one (see Assumptions
and SC-004). Putting the reformat in its own commit keeps the lint and test commits reviewable,
as the spec's edge cases ask.

**Alternatives considered**: `eslint-config-prettier` isn't needed, because
`tseslint.configs.recommended` holds no formatting rules. Tubigan doesn't use it either.

## R5. Test runner setup

**Decision**: Use Vitest 4 with a separate root `vitest.config.ts` that loads only
`vite-tsconfig-paths` (for the `~/` alias), uses `environment: 'node'`, and includes
`tests/**/*.test.ts`. The script is `"test": "vitest run"`.

**Rationale**:

- In the trial, Vitest 4.1 with the app's Vite 6 ran tests for all five areas in about 200 ms.
- The app's `vite.config.ts` loads the React Router and Tailwind plugins, which tests don't need.
  A separate config keeps them out.
- Route actions can be imported and called directly with a `Request`, so neither a server nor
  React Router's test helpers are needed.
- The root `tsconfig.json` includes `**/*`, so `pnpm typecheck` checks the test files too.
  Actions return `unknown` (`ActionFunction`), so tests cast the result to `Response`.

**Alternatives considered**:

- Reusing `vite.config.ts` with a `test` block works, but runs the React Router plugin in tests.
- Placing tests next to their code (`app/**/*.test.ts`) would let React Router's file-based
  routes pick up files in `app/routes/`. A top-level `tests/` folder avoids that.
- Tubigan's `@cloudflare/vitest-plugin` isn't needed until Step 3 moves to Workers.

## R6. Making tests repeatable

**Decision**:

- Dice tests stub `Math.random` with `vi.spyOn(Math, 'random')`, restored after each test.
- Range tests run many real rolls and check that every die is between 1 and its number of
  sides.
- The roll store's module-level list is cleared between tests with `vi.resetModules()` and a
  fresh dynamic import.
- The character test spies on `fetch` and asserts that it was never called.

**Rationale**: FR-011 and SC-006. `diceRoller.ts` calls `Math.random` directly in `rollDice`,
in `rollCustomFormula` and in `generateId`. The trial confirmed that stubbing it gives exact
totals: `2d6+3` with `0.5` gives 11.

**Alternatives considered**: Adding an injectable random source to `diceRoller.ts` changes app
code just for tests. Stubbing the global is enough.

## R7. What breaks quietly, and what to test

**Decision**: Five test files, one for each area:

- **`characterMigration.test.ts`**: the three branches of `migrateCharacterData`:
  - The current shape (`classes` not empty) is returned unchanged.
  - The old single-class shape (`class` and `level` as a string, no `classes`) becomes
    `classes[0]` with a numeric level, keeping the old fields.
  - No class at all gives `classes: []`.
- **`diceRoller.test.ts`**:
  - `rollCustomFormula`: `2d6+3`, `d20` and `1d8-1`. These return `null`: `abc`, `0d6`, `1d1`
    and `101d6`.
  - `parseDamageFormula`: with a damage type, without a modifier, and the d20 fallback.
  - `calculateAbilityModifier` and `calculateProficiencyBonus` at their boundaries.
- **`pdfFieldMapping.test.ts`**: a fixed sample character through `mapCharacterToPDF` and
  `mapCharacterToPDF2024`. The test checks `CharacterName`, `ClassLevel` in both its multiclass
  and single-class forms, `'Race '` (the PDF field name has a trailing space), and the six
  ability score fields, plus truncation of an over-long name.
- **`api.rolls.test.ts`**:
  - A body missing `id`, `timestamp` or `total` gets 400 and isn't stored.
  - A valid roll gets 200 and comes back from the loader.
  - `?since=` filters the list.
  - A body that isn't valid JSON gets 400.
  - A JSON `null` body gets 400.
- **`api.character.test.ts`**: form data with no `apiKey`, and with a blank one, both get 400
  and `fetch` isn't called.

**Rationale**: FR-005 to FR-010. These are the paths the spec names, and each one fails without
an obvious error. SC-005 is checked by breaking each module by hand once.

## R8. Invalid JSON on `/api/rolls` causes a server error today

**Decision**: Wrap `request.json()` in `app/routes/api.rolls.tsx` in a `try`, and check that
the result is an object before reading its fields. Answer
`{ "error": "Invalid roll data" }` with 400 in both cases.

**Rationale**: In the trial, a `POST` with the body `nope` made the action throw a
`SyntaxError`, so React Router answered 500. The body `null` throws a `TypeError` on `roll.id`.
FR-009 requires 400. The request and response shape for valid rolls doesn't change, so Step 3's
Durable Object move isn't affected.

## R9. Dependency audit

**Decision**: Run `pnpm run audit`, which is the root script
`pnpm audit --prod --audit-level high`, as the last CI step.

**Rationale**: On `master` today it passes, with 1 moderate advisory and no high or critical
ones. So FR-017 holds with no dependency changes. The script name has to be invoked as
`pnpm run audit`, because plain `pnpm audit` runs pnpm's built-in command and ignores the
script (Tubigan's ci.yml has a comment saying so).

**Exceptions** (FR-019): pnpm reads `pnpm.auditConfig.ignoreCves` in the root
`package.json`, and pnpm 9.15.9 also reads `ignoreGhsas`, for advisories that have no CVE
(confirmed in its bundled code during implementation). The README says to add an advisory there only after
review, with a comment in the pull request naming the advisory, why it doesn't apply, and a
date to look at it again. `package.json` can't hold comments, so the record lives in the pull
request and the README.

## R10. The order of checks, and the one local command

**Decision**: CI and the README's one-liner both run:

```text
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm build:obr && pnpm run audit
```

The README also gets a script, `"check"`, for the same chain, so the one-liner is `pnpm check`.

**Rationale**: FR-014, FR-018 and SC-007. Cheap checks run first. CI runs each as its own step,
so the failing step is named in the GitHub interface. The `check` script exists so local and CI
runs can't drift apart. CI still lists the steps on their own, so each one gets its own log.

## R11. Branch protection

**Decision**: A classic branch protection rule on `master`, set by hand:

- Require a pull request before merging (0 approvals, because there's one maintainer).
- Require status checks to pass, with **`ci`** required and "Require branches to be up to date
  before merging" on.
- "Do not allow bypassing the above settings" on.
- Force pushes and deletions off.

The README's Checks section lists these settings. The runbook copies them in Step 7.

**Rationale**: FR-020, SC-001 and SC-003. With 0 required approvals, the owner can still merge
their own pull requests once `ci` is green, but can't push to `master` directly or merge a red
pull request. The `ci` check name only appears in the "required checks" picker after the
workflow has run once, so the rule is set after this feature's own pull request has run CI.

**Alternatives considered**: A repository ruleset works the same way. A classic rule matches
Tubigan and the production plan's wording. Setting it with `gh api` is possible, but the plan
says to set it by hand, and doing it by hand keeps the change visible to the owner.

## R12. Fork pull requests

**Decision**: Use the `pull_request` trigger only, never `pull_request_target`.

**Rationale**: With `pull_request`, GitHub runs fork pull requests with a read-only token and no
secrets, which satisfies Story 2, scenario 3. `pull_request_target` would run with secrets and
write access against untrusted code.
