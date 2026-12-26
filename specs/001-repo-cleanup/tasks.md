---

description: "Task list for the repo cleanup feature"
---

# Tasks: Repo Cleanup

**Input**: Design documents from `specs/001-repo-cleanup/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/dev-commands.md](./contracts/dev-commands.md),
[quickstart.md](./quickstart.md)

**Tests**: The spec asks for no automated tests (lint and tests come in Step 2). Each story is
checked with the commands in [quickstart.md](./quickstart.md).

**Organization**: Tasks are grouped by user story, so each story can be done and checked on its
own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task).
- **[Story]**: The user story the task belongs to (US1–US5 from spec.md).
- Paths are relative to the repository root. The app is at the root and the extension is in
  `owlbear-extension/`.

---

## Phase 1: Setup

**Purpose**: Confirm the toolchain and record the baseline the success criteria compare
against.

- [X] T001 Confirm Node 22 and pnpm 9.15.9 are active (`node -v`, `corepack enable`, `pnpm -v` from the repo root, where `package.json`'s `packageManager` pins `pnpm@9.15.9`)
- [X] T002 Record the baseline in the PR description draft: the output of `git ls-files | wc -l` (expected about 2,966) and `git ls-files | grep -cE 'tmpclaude|node_modules'` (expected about 2,859)

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: Stop tracking stray files and fix the ignore rules **before** any install, so
`node_modules` never shows up in the diff (plan, implementation order step 1; research R5).

**⚠️ CRITICAL**: Do this before any story phase.

- [X] T003 Rewrite `.gitignore` to hold exactly these patterns, keeping the existing ones (data-model "Ignore rules"): `.DS_Store`, `node_modules/` (replacing `/node_modules/`), `/.react-router/`, `/build/`, `/public/obr/`, `tmpclaude-*/`, `.cursor/`, `.claude/worktrees/`, `.claude/settings.local.json`, `.dev.vars`, `.env*`
- [X] T004 Untrack the stray files without deleting local copies: `git rm -r --cached --quiet owlbear-extension/node_modules .cursor .claude/settings.local.json .claude/worktrees` and `git rm -r --cached --quiet 'tmpclaude-*-cwd'` (FR-010, FR-011)
- [X] T005 Delete the 49 empty `tmpclaude-*-cwd/` folders from disk at the repo root (`rm -rf tmpclaude-*-cwd`). Do not delete `.claude/worktrees/` folders or `.claude/settings.local.json` from disk.
- [X] T006 Verify: `git ls-files | grep -E 'tmpclaude|node_modules'` prints nothing, and `git ls-files .cursor .claude/worktrees .claude/settings.local.json` prints nothing. Commit as "Untrack stray files and extend .gitignore".

**Checkpoint**: Git tracks about 100 files. The story phases can begin.

---

## Phase 3: User Story 1 - Fresh checkout runs the app (Priority: P1) 🎯 MVP

**Goal**: One `pnpm install` at the root installs the app and the extension, and `pnpm dev`
serves a working generator.

**Independent Test**: Quickstart §1 (`pnpm install --frozen-lockfile` only) and §4 steps 1–4,
on a fresh clone.

- [X] T007 [P] [US1] Create `pnpm-workspace.yaml` at the repo root containing `packages:` with the single entry `- owlbear-extension` (research R4)
- [X] T008 [P] [US1] Create `.nvmrc` at the repo root containing `22` (FR-003)
- [X] T009 [P] [US1] Delete `package-lock.json` and `owlbear-extension/package-lock.json` (FR-004)
- [X] T010 [P] [US1] Delete the unused line 9 of `app/root.tsx`, `import { createBrowserRouter, RouterProvider } from 'react-router-dom';`. Neither name is used in the file (FR-001, research R1).
- [X] T011 [US1] Edit `package.json`:
  - rename `"name"` to `"dnd-ai-character-creator"` (FR-014);
  - add `"engines": { "node": ">=22 <23" }`;
  - change `"build:obr"` to `"pnpm --filter dnd-character-creator-owlbear build"`;
  - keep `"packageManager"` unchanged (research R4).
- [X] T012 [US1] Run `pnpm install` at the repo root and confirm it writes exactly one lock file, `pnpm-lock.yaml`, at the root, and none in `owlbear-extension/`. Run `git status --porcelain` and confirm no `node_modules` paths appear. Depends on T007, T009 and T011.
- [X] T013 [US1] Rewrite the "Getting Started" section near the top of `README.md` (about lines 27–55):
  - prerequisites: Node 22 (`nvm use`, which reads `.nvmrc`) and `corepack enable` for pnpm 9;
  - a note to delete old `node_modules` folders from an npm install first;
  - the commands `pnpm install`, `pnpm dev` (http://localhost:5173), `pnpm build`, `pnpm build:obr` and `pnpm typecheck`, as in contracts/dev-commands.md.
  - Drop the "(or npm/yarn)" wording (FR-005).
- [ ] T014 [US1] *(Partly done: a cold-cache first load has 0 console errors and `/form-field-extractor` loads. Generation, the character sheet, rolls and PDF export still need your own OpenRouter key.)* Run `pnpm dev`, open `http://localhost:5173`, confirm there are no browser console errors, and confirm generation, the character sheet, a dice roll and PDF export work with your own OpenRouter key (quickstart §4 steps 1–4; SC-001, FR-009). Commit as "Switch to a pnpm workspace and fix the root import".

**Checkpoint**: A fresh clone installs and runs. This is the MVP.

---

## Phase 4: User Story 2 - Builds and type checks pass (Priority: P1)

**Goal**: `pnpm typecheck`, `pnpm build` and `pnpm build:obr` exit 0 on a fresh clone.

**Independent Test**: Quickstart §1.

- [X] T015 [P] [US2] Delete the orphaned starter route `app/routes/home.tsx` and the folder `app/welcome/` (`welcome.tsx`, `logo-dark.svg`, `logo-light.svg`). Neither is listed in `app/routes.ts` or imported elsewhere; confirm with `git grep -n "welcome\|routes/home" -- app` before deleting (research R2).
- [X] T016 [P] [US2] Add `"exclude": ["owlbear-extension", ".claude", "build", "node_modules"]` to the root `tsconfig.json`. Leave `include` and `"strict": true` unchanged, and add no `skipLibCheck` changes or `// @ts-ignore` (research R2).
- [X] T017 [P] [US2] Add `"typecheck": "tsc --noEmit"` to `scripts` in `owlbear-extension/package.json`.
- [X] T018 [US2] Change the root `package.json` `"typecheck"` script to `"react-router typegen && tsc && pnpm --filter dnd-character-creator-owlbear typecheck"` (contracts/dev-commands.md). Depends on T017.
- [X] T019 [US2] Run `pnpm typecheck`, `pnpm build` and `pnpm build:obr` at the repo root. All three exit 0, and `typecheck` prints no `error TS` lines. Fix any remaining errors in code, not by loosening config (FR-006, FR-007, FR-008, SC-002). Commit as "Fix type check and build".

**Checkpoint**: US1 and US2 together meet everything Step 2's CI needs.

---

## Phase 5: User Story 3 - The repository holds only source files (Priority: P2)

**Goal**: No old deploy paths or unread data files remain, and there is one lock file.

**Independent Test**: Quickstart §2, and the second command of §3.

- [X] T020 [P] [US3] Delete `vercel.json`, `Dockerfile` and `.dockerignore` at the repo root (FR-012).
- [X] T021 [P] [US3] Delete `public/404.html`, after confirming with `git grep -n "404.html"` that only GitHub Pages used it (FR-012, spec assumption).
- [X] T022 [P] [US3] Delete the root `field-attributes.json` and the folder `my-react-router-app/`, after confirming with `git grep -n "field-attributes\|my-react-router-app" -- app owlbear-extension package.json` that nothing reads them. Keep `app/routes/form-field-extractor.tsx` and its entry in `app/routes.ts` (FR-013).
- [X] T023 [US3] In `package.json`, remove the `"homepage"` field, the `"predeploy"` and `"deploy"` scripts, and the `"gh-pages"` dev dependency. Keep `"start"`. Then run `pnpm install` to update `pnpm-lock.yaml` (FR-012, research R6).
- [X] T024 [US3] In `README.md`, delete the second, template "Getting Started" section, the "Docker Deployment" section and the rest of the starter-template deployment text (about lines 127–190, including the `package-lock.json (or pnpm-lock.yaml, or bun.lockb)` tree). Confirm `git grep -niE 'gh-pages|vercel|docker' -- package.json README.md` prints nothing (SC-005).
- [X] T025 [US3] Verify against data-model "Tracked file set":
  - `git ls-files | wc -l` is under 200;
  - `git ls-files '*lock*'` prints only `pnpm-lock.yaml`;
  - after `pnpm build && pnpm build:obr`, `git status --porcelain` shows nothing new.

  Commit as "Remove old deploy paths and leftovers".

**Checkpoint**: The tracked file set meets every rule in data-model.md.

---

## Phase 6: User Story 4 - No debug code or hidden side effects (Priority: P2)

**Goal**: Nothing calls the `127.0.0.1:7242` debug collector, and nothing writes files.

**Independent Test**: Quickstart §3 (first command) and §4 steps 6–7.

- [X] T026 [P] [US4] In `app/routes/api.character.tsx`, delete every `// #region agent log` … `// #endregion` block:
  - the five `fetch('http://127.0.0.1:7242/ingest/…')` calls (about lines 236, 246, 424, 477 and 602);
  - the `try { … appendFileSync(logPath, payload) … } catch` block in the outer `catch` (about lines 590–600).

  Then delete the now-unused imports `import { appendFileSync, mkdirSync } from "fs";` (line 3) and `import { join } from "path";` (line 4). Keep `console.error("❌ API Error:", error)` and the existing 500 response unchanged (FR-015, FR-016, research R3).
- [X] T027 [P] [US4] In `app/hooks/useCharacterGenerator.ts`, delete the `// #region agent log` block holding the `fetch('http://127.0.0.1:7242/ingest/…')` call (about line 110), and leave the surrounding level-up request logic unchanged (FR-015).
- [X] T028 [US4] Run `git grep -nE '127\.0\.0\.1:7242|#region agent log|appendFileSync|writeFileSync|mkdirSync|from "fs"' -- app` and confirm it prints nothing. Re-run `pnpm typecheck && pnpm build`, then generate a character with `pnpm dev` while watching the Network tab: there's no request to `127.0.0.1:7242` and no `.cursor/debug.log` is created (SC-004). Commit as "Remove debug collector calls and file log".

**Checkpoint**: The app makes no hidden network calls or file writes.

---

## Phase 7: User Story 5 - Local preview works on Linux and Windows (Priority: P3)

**Goal**: The editor launch configuration starts the dev server on either platform.

**Independent Test**: Quickstart §5.

- [X] T029 [US5] Replace `.claude/launch.json`'s single Windows entry with two configurations, both on `"port": 5173` (research R8):
  - `{"name": "dnd-app", "runtimeExecutable": "pnpm", "runtimeArgs": ["dev"]}`;
  - `{"name": "dnd-app-windows", "runtimeExecutable": "cmd", "runtimeArgs": ["/c", "pnpm", "dev"]}`.
- [X] T030 [US5] Add one line to `README.md`'s "Getting Started" saying to use the `dnd-app` launch configuration on Linux and macOS, and `dnd-app-windows` on Windows (FR-017). Depends on T013.
- [X] T031 [US5] Start the `dnd-app` configuration on Linux and confirm the dev server comes up on port 5173. Note in the PR that Windows needs checking by someone on Windows, if no one checked it. Commit as "Make launch config work on Linux and Windows".

---

## Phase 8: Polish & cross-cutting

- [X] T032 Run all of [quickstart.md](./quickstart.md) §1–§6 on a **fresh clone** of the feature branch in an empty folder, and record each result (pass or fail) in the PR description.
- [X] T033 [P] Re-read `README.md` top to bottom and confirm every command in "Getting Started" works as written, with no npm, yarn, GitHub Pages, Vercel or Docker references left (SC-006).
- [X] T034 [P] In `docs/production-plan.md`, change Step 1's **Status** in the steps table to "In review", and correct the Step 1 "Why" text that says the type check fails with 24 errors: on a fresh install it fails with 2, and the build also fails (research R2).
- [ ] T035 Open a PR from this branch to `master` with the baseline from T002, the after-counts, and the quickstart results.

---

## Dependencies & execution order

### Phase dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: after Setup. Blocks every story, because the ignore rules must be
  in place before any `pnpm install`.
- **US1 (Phase 3)**: after Foundational.
- **US2 (Phase 4)**: after US1. It needs the workspace install (T012), and T018 edits the same
  `package.json`.
- **US3 (Phase 5)**: after US1. T023 edits `package.json` and re-runs the install. T020–T022 can
  start right after Foundational.
- **US4 (Phase 6)**: after Foundational. It touches only `app/` source files, so it can run
  alongside US1–US3. Its checks (T028) need US1's install.
- **US5 (Phase 7)**: T029 can run any time after Foundational. T030 needs T013.
- **Polish (Phase 8)**: after all stories.

### Shared-file ordering (no [P] across these)

- `package.json`: T011 → T018 → T023.
- `README.md`: T013 → T024 → T030 → T033.

### Parallel opportunities

- **US1**: T007, T008, T009 and T010 (four different files) together, then T011 → T012.
- **US2**: T015, T016 and T017 together, then T018 → T019.
- **US3**: T020, T021 and T022 together, then T023 → T024 → T025.
- **US4**: T026 and T027 together, then T028.
- **Across stories**: once Foundational is done, US4 (T026, T027) and T029 can be done alongside
  US1.

### Parallel example: User Story 1

```text
T007  Create pnpm-workspace.yaml
T008  Create .nvmrc
T009  Delete both package-lock.json files
T010  Remove unused import in app/root.tsx
→ then T011 (package.json) → T012 (pnpm install) → T013 (README) → T014 (smoke test)
```

---

## Implementation strategy

### MVP first

1. Phase 1 and Phase 2: stray files untracked and ignored.
2. Phase 3 (US1): a fresh clone installs and runs. **Stop and check** with quickstart §1 install
   and §4.
3. Phase 4 (US2): checks pass. Together with US1, this unblocks Step 2 (CI merge gate).

### Incremental delivery

Each phase ends in its own commit, so the PR reads as one story per commit: Foundational → US1 →
US2 → US3 → US4 → US5 → Polish. All of it ships as **one PR**, since Step 1 is a single feature
in the production plan.
