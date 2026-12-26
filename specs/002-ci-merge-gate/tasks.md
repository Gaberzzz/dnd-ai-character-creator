---

description: "Task list for the CI merge gate feature"
---

# Tasks: CI Merge Gate

**Input**: Design documents from `specs/002-ci-merge-gate/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/check-commands.md](./contracts/check-commands.md),
[contracts/api-rolls.md](./contracts/api-rolls.md), [quickstart.md](./quickstart.md)

**Tests**: Requested. User Story 4 (FR-004 to FR-011) is the first test suite. The test tasks
there are the deliverable, not optional extras.

**Organization**: Tasks are grouped by user story, so each story can be done and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task).
- **[Story]**: The user story the task belongs to (US1–US5 from spec.md).
- Paths are relative to the repository root. The app is at the root and the extension is in
  `owlbear-extension/`.

---

## Phase 1: Setup

**Purpose**: Add the tools, their configs and the scripts ([research.md](./research.md) R1, R4,
R5, R10).

- [X] T001 Confirm Node 22 and pnpm 9.15.9 are active (`node -v`, `pnpm -v` from the repo root), and that `pnpm install --frozen-lockfile && pnpm typecheck && pnpm build && pnpm build:obr` passes on the current branch, before any change
- [X] T002 Add the root dev dependencies with `pnpm add -D -w eslint@^9 @eslint/js@^9 typescript-eslint@^8 prettier@^3 vitest@^4`, which updates `package.json` and `pnpm-lock.yaml`
- [X] T003 [P] Create `eslint.config.js`: `tseslint.config(...)` with an `ignores` block `['**/node_modules/**', '**/build/**', '**/dist/**', '.react-router/**', '**/.react-router/**', 'public/obr/**', '.claude/**', '.specify/**', 'specs/**']`, then `js.configs.recommended` and `...tseslint.configs.recommended`. Copy the layout of Tubigan's `eslint.config.js`, without its money rule (R1)
- [X] T004 [P] Create `.prettierrc` with exactly `{ "singleQuote": true, "printWidth": 100, "trailingComma": "all" }`, and `.prettierignore` listing `node_modules/`, `build/`, `dist/`, `coverage/`, `.react-router/`, `public/obr/`, `public/*.pdf`, `pnpm-lock.yaml`, `specs/`, `.specify/` and `.claude/` (R4)
- [X] T005 [P] Create `vitest.config.ts` using `defineConfig` from `vitest/config`, with `plugins: [tsconfigPaths()]` (from `vite-tsconfig-paths`) and `test: { include: ['tests/**/*.test.ts'], environment: 'node', restoreMocks: true }`. Don't import the app's `vite.config.ts` (R5)
- [X] T006 Add root scripts to `package.json`, as in [contracts/check-commands.md](./contracts/check-commands.md):
  - `"lint": "eslint ."`
  - `"format": "prettier --write ."`
  - `"format:check": "prettier --check ."`
  - `"test": "vitest run"`
  - `"audit": "pnpm audit --prod --audit-level high"`
  - `"check": "pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm build:obr && pnpm run audit"`
- [X] T007 Commit Setup as one commit ("Add lint, format and test tooling")

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: Make `master`'s code pass the new format and lint checks, so the gate can be green
(FR-003). No story can be checked until this is done.

**⚠️ CRITICAL**: The reformat in T008 must be its own commit, holding only formatting changes.

- [X] T008 Run `pnpm format` (about 48 files change), check that `pnpm typecheck && pnpm build && pnpm build:obr` still pass, and commit the result alone as "Format with Prettier" (R4)
- [X] T009 Run `pnpm exec eslint . --fix` for the auto-fixable rules (`prefer-const` and others), then review the diff, and keep it only if `pnpm typecheck` still passes
- [X] T010 [P] Fix the lint errors in `app/routes/api.character.tsx` (18 errors, mostly `no-explicit-any`). Type the OpenRouter request and response, the tool-call arguments and `existingCharacter` with local interfaces, or with `unknown` plus narrowing. Don't change behaviour, and don't add disable comments (R3)
- [X] T011 [P] Fix the lint errors in `app/utils/dnd5e-api.ts` (10 errors). Type the D&D 5e API response shapes it reads (R3)
- [X] T012 [P] Fix the lint errors in `app/utils/diceRoller.ts` (6 errors), `app/utils/pdfFieldMapping.ts` (5 errors) and `app/utils/characterMigration.ts` (1 error). Change `migrateCharacterData(data: any)` to `(data: unknown)` and narrow it, keeping the same three branches and return values (R3)
- [X] T013 [P] Fix the lint errors in `app/hooks/useCharacterGenerator.ts` (5 errors) and `app/hooks/useCharacterSheet.ts` (4 errors)
- [X] T014 [P] Fix the lint errors in `app/routes/form-field-extractor.tsx` (5 errors) and `app/components/PromptInput.tsx` (1 error)
- [X] T015 [P] Fix the lint errors in `app/components/character-sheet/`: `CombatStatsBar.tsx` (2), `ActionsTab.tsx` (2), and 1 each in `SpellsTab.tsx`, `MentalStatsPanel.tsx`, `LeftStatsPanel.tsx`, `InventoryTab.tsx`, `FeaturesTab.tsx`, `CharacterSheetHeader.tsx`, `BackgroundTab.tsx` and `AbilityCardsPanel.tsx`
- [X] T016 Confirm that `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm build` and `pnpm build:obr` all exit with status 0. Run `pnpm dev`, generate a character, open the sheet, roll dice and export a PDF, checking that behaviour hasn't changed. Then commit as "Fix lint errors". If a rule had to be relaxed, it must have a one-line reason in `eslint.config.js` (FR-003)

**Checkpoint**: `master`'s code is clean under lint and format, and only tests and CI are
missing.

---

## Phase 3: User Story 1 - A broken pull request can't be merged (Priority: P1) 🎯 MVP

**Goal**: One automatic check named `ci` that fails on a type error, a lint error, a failing test
or a broken build.

**Independent Test**: [quickstart.md](./quickstart.md) §6 and §7. Each throwaway pull request
shows `ci` red with the merge blocked, and a direct push to `master` is refused. These run after
merge (Phase 8), once branch protection is on.

- [X] T017 [US1] Create `.github/workflows/ci.yml`, copied from Tubigan's (R1), with these changes:
  - `name: ci`, and `on: pull_request: branches: [master]` and `push: branches: [master]` (never `pull_request_target`, R12);
  - `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }`;
  - one job `ci` with `runs-on: ubuntu-latest`, `timeout-minutes: 20` and `permissions: contents: read`;
  - steps: `actions/checkout@v4`, `pnpm/action-setup@v4` (no `version:`, so it reads `packageManager`), `actions/setup-node@v4` with `node-version-file: .nvmrc` and `cache: pnpm`, then one `run:` each for `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`, `pnpm build:obr` and `pnpm run audit`, in that order;
  - a top comment saying there are no secrets and no deploys;
  - no `env:` holding secrets, and no deploy steps (FR-012 to FR-016).
- [X] T018 [US1] Check `.github/workflows/ci.yml` against [data-model.md § Check](./data-model.md#check-ci). The step order must match the `check` script in `package.json` exactly (R10)

**Checkpoint**: The workflow file is ready. It goes green only once Phases 4–7 are done, because
`pnpm test` needs the test files from US4.

---

## Phase 4: User Story 2 - A clean pull request goes green (Priority: P1)

**Goal**: `master` passes every step of `ci`, so a clean pull request can merge.

**Independent Test**: Open this feature's pull request. `ci` passes within 10 minutes (SC-002),
and a later push triggers a new run that cancels the old one.

- [X] T019 [US2] Run `pnpm check` on a fresh clone of this branch in a scratch folder (`git clone`, then `pnpm install --frozen-lockfile`), and confirm it exits with status 0 (SC-004, SC-007). Run this after Phase 6
- [ ] T020 [US2] Push the branch and open the pull request into `master`. Confirm that the `ci` check runs every step and passes in under 10 minutes. Then push one more commit and confirm that the earlier run is cancelled and a new run reports on the latest commit (FR-016)

**Checkpoint**: The feature's own pull request is green.

---

## Phase 5: User Story 3 - The same checks run locally with one command each (Priority: P2)

**Goal**: The README lists each check and the one command that runs them all the way CI does.

**Independent Test**: On a fresh clone, every command in the README's "Checks" section exits
with status 0 on this branch, and `pnpm check` runs the same steps as `ci.yml`.

- [X] T021 [US3] Replace the README's "Checks and builds" section in `README.md` with a "Checks" section that covers:
  - the one-liner `pnpm check`, and a note that CI runs the same steps on every pull request;
  - each command on its own: `pnpm typecheck`, `pnpm lint`, `pnpm format` (rewrites) and `pnpm format:check` (check only), `pnpm test`, `pnpm build` and `pnpm build:obr` (the extension, into `public/obr/`), and `pnpm run audit`, with the note that plain `pnpm audit` is pnpm's built-in command (FR-018).
- [X] T022 [US3] Add a "Branch protection" note under "Checks" in `README.md`, with the settings from [data-model.md § Merge rule](./data-model.md#merge-rule-branch-protection-on-master), as a click path:
  - GitHub → Settings → Branches → `master`;
  - require a pull request (0 approvals);
  - require the `ci` check, with branches up to date;
  - no bypassing;
  - no force pushes or deletion (FR-020).

**Checkpoint**: A developer can reproduce CI locally from the README alone.

---

## Phase 6: User Story 4 - Tests catch the parts that break quietly (Priority: P2)

**Goal**: Five test files, one for each quiet-failure area, plus the `/api/rolls` fix
([research.md](./research.md) R6–R8).

**Independent Test**: `pnpm test` passes, and each break in [quickstart.md](./quickstart.md) §3
makes the named test file fail (SC-005). Ten runs in a row give the same result (SC-006).

### Fix the roll input checks first

- [X] T023 [US4] Write `tests/api.rolls.test.ts` first. Call `action` and `loader` from `~/routes/api.rolls` with `new Request('http://localhost/api/rolls', ...)` and `{ params: {}, context: {} }`, and cast the result to `Response`. Before each test, call `vi.resetModules()` and import the route again, so the module-level roll list in `app/utils/rollStore.server.ts` starts empty. Cases, from [contracts/api-rolls.md](./contracts/api-rolls.md):
  - a valid roll answers 200 `{ "success": true }`, and `GET` returns it with `characterName` `"Unknown"` when it was missing;
  - a roll missing `id`, missing `timestamp` or with `total` undefined answers 400 `{ "error": "Invalid roll data" }`, and `GET` returns `[]`;
  - the body `nope` answers 400 with the same body;
  - the bodies `null`, `[]` and `5` each answer 400 with the same body;
  - `GET ?since=<ISO time>` returns only rolls with a later `timestamp`.

  The invalid-JSON and non-object cases must fail before T024.
- [X] T024 [US4] In `app/routes/api.rolls.tsx`, wrap `await request.json()` in `try`/`catch`, and answer `Response.json({ error: "Invalid roll data" }, { status: 400 })` when parsing fails or when the result isn't a non-null, non-array object. Keep the existing `id`/`timestamp`/`total` check and the `"Unknown"` default unchanged (FR-009, R8). `tests/api.rolls.test.ts` now passes. Commit as "Answer 400 to invalid roll bodies"

### The other areas

- [X] T025 [P] [US4] Write `tests/api.character.test.ts`. Call `action` from `~/routes/api.character` with a `POST` whose body is a `FormData` with no `apiKey`, and again with `apiKey` set to `'   '`. Each must answer 400 with `{ "error": "Missing API key", "details": "Enter your OpenRouter API key to generate a character." }`, and a `vi.spyOn(globalThis, 'fetch')` must show no calls (FR-010)
- [X] T026 [P] [US4] Write `tests/characterMigration.test.ts` for `migrateCharacterData` from `~/utils/characterMigration`. Cases:
  - a character with a non-empty `classes` array is returned unchanged;
  - an old single-class character (`class: 'Wizard'`, `subclass: 'Evocation'`, `level: '3'`, `classDescription`, no `classes`) gives `classes: [{ name: 'Wizard', subclass: 'Evocation', level: 3, description: <the description> }]`, and keeps `class`, `level`, `subclass`, `characterName` and the ability scores;
  - a `level` that isn't a number gives level 1;
  - a character with neither `class` nor `classes` gives `classes: []` (FR-005, R7).
- [X] T027 [P] [US4] Write `tests/diceRoller.test.ts` for `~/utils/diceRoller` (FR-006, R6, R7):
  - **`rollCustomFormula`**:
    - with `vi.spyOn(Math, 'random').mockReturnValue(0.5)`, `'2d6+3'` gives `rolls` `[4, 4]` and `total` 11, `'d20'` gives 11, and `'1d8-1'` gives 4;
    - `'abc'`, `'0d6'`, `'1d1'`, `'101d6'` and `'1d1001'` each return `null`;
    - with the real random source, 200 rolls of `'3d6'` keep every die in 1–6.
  - **`parseDamageFormula`**:
    - `'1d8 + 2 piercing'` gives `{ diceCount: 1, diceSides: 8, modifier: 2 }`;
    - `'2d6-1'` gives a modifier of −1;
    - `'1d10'` gives a modifier of 0;
    - `'nonsense'` gives the `{ 1, 20, 0 }` fallback, with `console.warn` spied on and silenced.
  - **`calculateAbilityModifier`**: 10 → 0, 11 → 0, 8 → −1, 20 → 5, 1 → −5.
  - **`calculateProficiencyBonus`**: levels 1, 4, 5, 9, 13, 17 and 20 give 2, 2, 3, 4, 5, 6 and 6.
- [X] T028 [P] [US4] Write `tests/pdfFieldMapping.test.ts` with one fixed sample `CharacterData` (typed, no `any`). Through `mapCharacterToPDF`, check that `CharacterName`, `PlayerName`, `'Race '` (with the trailing space), `Background`, `Alignment`, and `STR`, `DEX`, `CON`, `INT`, `WIS` and `CHA` equal the sample's values. Check that `ClassLevel` is `'Fighter (Champion) 3 / Wizard 2 • Level 5'` for a two-class sample, and the single-class form for a sample with only `class`/`subclass`/`level`. Check that a 300-character name is cut to 255. Run the same main-field checks through `mapCharacterToPDF2024`. If an exact string differs from the real output, read `app/utils/pdfFieldMapping.ts` and assert what the code is meant to produce (FR-007)
- [X] T029 [US4] Run `pnpm test` 10 times in a row (`for i in $(seq 10); do pnpm test --silent || echo FAIL; done`) and confirm there's no `FAIL` (SC-006). Then confirm that `pnpm typecheck` and `pnpm lint` pass with the test files included
- [X] T030 [US4] Do each break from [quickstart.md](./quickstart.md) §3 one at a time (characterMigration level, the dice `+ 1`, the STR mapping, the `!roll.id` check, the missing-key return). Confirm that the named test file fails, then revert. Record "5/5 caught" for the pull request description (SC-005). Commit the four test files as "Add first tests"

**Checkpoint**: `pnpm test` is green and catches all five quiet failures.

---

## Phase 7: User Story 5 - Known security advisories don't ship (Priority: P3)

**Goal**: The audit step runs in CI and passes on `master`, and exceptions follow a documented
process.

**Independent Test**: `pnpm run audit` exits with status 0 on this branch, and `ci.yml` runs it
as its last step.

- [X] T031 [US5] Run `pnpm run audit` and confirm that it reports no high or critical advisories (1 moderate is expected, R9). If any high advisory appears, update or replace that dependency in `package.json` (or `owlbear-extension/package.json`) and run `pnpm install`, rather than ignoring it (FR-017)
- [X] T032 [US5] Check whether pnpm 9.15 reads `pnpm.auditConfig.ignoreGhsas` as well as `ignoreCves` (pnpm docs or changelog), then add an "Audit exceptions" note under "Checks" in `README.md`. It says that the audit covers production dependencies only. It says that a new advisory is fixed in its own pull request by updating the dependency. It says that an advisory with no fix may be added to `pnpm.auditConfig.ignoreCves` (or `ignoreGhsas`, if supported) in `package.json`, only in a pull request that names the advisory, explains why it doesn't apply, and gives a date to review it again (FR-019, R9)

**Checkpoint**: All five stories are done in code and docs.

---

## Phase 8: Polish, merge and branch protection

**Purpose**: Final checks, then the manual steps that can only happen on GitHub.

- [ ] T033 Run `pnpm check` and the scratch-clone check from T019, then commit the workflow and README as "Add CI merge gate". Push, and confirm that `ci` is green on the pull request (T020)
- [ ] T034 Fill in the pull request description: the lint error count fixed (67), the files reformatted (48), the `/api/rolls` 500 → 400 fix, "5/5 caught" from T030, and the branch protection steps the owner must do after merge
- [ ] T035 After `ci` has run once on the pull request, the repository owner sets branch protection on `master` by hand, following [quickstart.md](./quickstart.md) §5, then merges the pull request through the merge button (FR-020)
- [ ] T036 Run [quickstart.md](./quickstart.md) §6: three throwaway pull requests (`gate-test-type`, `gate-test-lint`, `gate-test-test`) each show `ci` red with the merge blocked. Close them and delete the branches (SC-001)
- [ ] T037 Run [quickstart.md](./quickstart.md) §7: a direct push to `master` is refused for the owner. Drop the local commit afterwards (SC-003)
- [ ] T038 In `docs/production-plan.md`, set Step 2's **Status** to "Done" in the table once T035–T037 pass. Until then, set it to "In review" when the pull request opens

---

## Dependencies & execution order

### Phase dependencies

- **Setup (Phase 1)**: needs Step 1 merged (it is).
- **Foundational (Phase 2)**: needs Setup. Blocks every story, because CI can't be green while
  lint or format fail.
- **US1 (Phase 3)**: needs Foundational. Writing the workflow doesn't depend on the other
  stories, but it only goes green after US4.
- **US2 (Phase 4)**: needs US1, US3, US4 and US5 in the branch. It is the green run of the whole
  pull request.
- **US3 (Phase 5)**: needs Setup (the scripts). It is independent of US1 and US4.
- **US4 (Phase 6)**: needs Setup (Vitest) and Foundational (lint-clean code to test against).
- **US5 (Phase 7)**: needs Setup (the `audit` script). T032 edits `README.md` after US3.
- **Phase 8**: needs everything. T035–T037 need the pull request to have run `ci`, and T036–T037
  need branch protection on.

### Shared-file ordering (no [P] across these)

- `package.json`: T002 → T006 (→ T031, if a dependency must change).
- `README.md`: T021 → T022 → T032.
- `app/routes/api.rolls.tsx`: T023 (test) → T024 (fix).
- `app/utils/characterMigration.ts`: T012 (lint) comes before T026 (its test).

### Parallel opportunities

- T003, T004 and T005: three new config files.
- T010–T015: lint fixes in separate files.
- T025–T028: four separate test files, after T024.
- US3 (T021–T022) can run alongside US4 (T023–T030).

### Parallel example: User Story 4

```text
After T024:
  T025 tests/api.character.test.ts
  T026 tests/characterMigration.test.ts
  T027 tests/diceRoller.test.ts
  T028 tests/pdfFieldMapping.test.ts
Then T029 → T030.
```

---

## Implementation strategy

**MVP**: Setup, Foundational, US1 and enough of US4 for `pnpm test` to pass. That's a gate that
blocks type, lint and test errors. In practice the whole feature is one pull request, because the
gate is only useful once `master` is fully green.

**Commit order** (plan.md, "Delivery order"):

1. Tooling (T007).
2. Format (T008).
3. Lint fixes (T016).
4. Roll checks (T024).
5. Tests (T030).
6. CI workflow and README (T033).

**After merge**: branch protection, then the gate tests (T035–T037), then mark Step 2 done in the
production plan (T038).
