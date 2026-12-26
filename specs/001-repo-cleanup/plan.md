# Implementation Plan: Repo Cleanup

**Branch**: `claude/speckit-specify-step-1-d88379` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-repo-cleanup/spec.md`

## Summary

Make a fresh clone install with one command, then start, build and type check with no errors,
with git tracking only source files. Research ([research.md](./research.md)) found the real
breakage is smaller than the production plan says:

- The build fails on one unused `react-router-dom` import.
- The type check finds 2 errors (that import, and an orphaned starter route), not 24. The rest
  came from the root `tsconfig.json` sweeping up `.claude/worktrees/` copies and the Owlbear
  extension.

The approach:

- Delete the dead import and the starter leftovers.
- Scope the type check, and make the extension a pnpm workspace package with one root lock file.
- Pin Node 22.
- Untrack and ignore the 2,860+ stray files, and remove the debug code and the old deploy paths.
- Rewrite the README's setup section.

Every fix was tried in a scratch copy: `pnpm install`, `pnpm typecheck`, `pnpm build` and
`pnpm build:obr` all pass.

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22 (`.nvmrc`)

**Primary Dependencies**:
- App: React Router 7 (framework mode, SSR), React 19, Vite 6, Tailwind 4.
- Extension: React 18, Vite 6, `@owlbear-rodeo/sdk`.

**Package manager**: pnpm 9.15.9, through the `packageManager` field and Corepack. The root and
`owlbear-extension` form one workspace.

**Storage**: N/A. Nothing changes in the in-memory roll store.

**Testing**: No automated tests yet (Step 2). Checks are `pnpm typecheck`, `pnpm build`,
`pnpm build:obr`, `git ls-files` greps, and a manual smoke test ([quickstart.md](./quickstart.md)).

**Target Platform**: Developer machines on Linux and Windows (and macOS), with the dev server at
`localhost:5173`.

**Project Type**: Web app: a React Router full-stack app, plus an Owlbear Rodeo extension
package.

**Performance Goals**: N/A.

**Constraints**:
- No change in behaviour for players (FR-009).
- The type checker stays strict, with no blanket ignores.
- Removing files from tracking must not delete developers' local ignored files.

**Scale/Scope**: About 100 tracked files after cleanup, down from 2,966. Code edits touch 4
source files, and 4 starter or debug files are deleted.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so there are no ratified
principles to check. Until `/speckit-constitution` is run, this plan checks against the
production plan's **Rules for every step**:

| Rule | This feature | Status |
| ---- | ------------ | ------ |
| No secrets in source | Adds `.dev.vars` and `.env*` to `.gitignore`. Adds no secrets. | Pass |
| OpenRouter key never reaches the browser | No change in key handling. Removes a browser-side debug `fetch`. | Pass |
| Stay on the free plan | No services added | Pass |
| Every change goes through a PR | Delivered as one PR from this branch | Pass |
| Logs never hold prompts, characters or keys | Removes the debug collector calls and the file log. Keeps `console.error` of the error only. | Pass |
| Production address is permanent | Not touched (Step 3) | N/A |
| Keep it simple | Uses one workspace file and two launch entries. Adds no wrapper scripts or new tools. | Pass |

**Post-design re-check**: still passes. Phase 1 adds no services, dependencies or runtime code.

## Project Structure

### Documentation (this feature)

```text
specs/001-repo-cleanup/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0: findings and decisions R1–R9
├── data-model.md        # Phase 1: tracked-file set, ignore rules, workspace
├── quickstart.md        # Phase 1: fresh-clone validation run
├── contracts/
│   └── dev-commands.md  # Phase 1: commands developers and CI (Step 2) rely on
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

The files this feature changes (✎ edit, ＋ add, ✗ delete, ⊘ untrack and ignore):

```text
.
├── package.json              ✎ name, scripts (build:obr, typecheck), engines; drop gh-pages, homepage, predeploy, deploy
├── pnpm-workspace.yaml       ＋ packages: [owlbear-extension]
├── pnpm-lock.yaml            ＋ single root lock file
├── package-lock.json         ✗
├── .nvmrc                    ＋ 22
├── .gitignore                ✎ node_modules/, tmpclaude-*/, .cursor/, .claude/worktrees/, .claude/settings.local.json, .dev.vars, .env*
├── tsconfig.json             ✎ exclude owlbear-extension, .claude, build, node_modules
├── README.md                 ✎ one pnpm "Getting Started"; drop the template copy and the Docker section
├── .claude/launch.json       ✎ dnd-app (pnpm) + dnd-app-windows (cmd /c pnpm)
├── .claude/settings.local.json   ⊘
├── .claude/worktrees/*       ⊘ (3 gitlinks)
├── .cursor/debug.log         ⊘
├── tmpclaude-*-cwd/          ⊘ ✗ (49)
├── vercel.json, Dockerfile, .dockerignore   ✗
├── field-attributes.json, my-react-router-app/   ✗
├── public/404.html           ✗
├── app/
│   ├── root.tsx              ✎ remove unused react-router-dom import
│   ├── routes/api.character.tsx      ✎ remove 5 debug fetches, file write, fs/path imports
│   ├── hooks/useCharacterGenerator.ts ✎ remove 1 debug fetch
│   ├── routes/home.tsx       ✗ orphaned starter route
│   └── welcome/              ✗ starter component and logos
└── owlbear-extension/
    ├── package.json          ✎ add "typecheck": "tsc --noEmit"
    ├── package-lock.json     ✗
    └── node_modules/         ⊘ (2,810 files)
```

**Structure Decision**: Keep the current layout: the React Router app at the root and the
extension in `owlbear-extension/`. They're tied together as a pnpm workspace rather than moved
into `apps/` and `packages/` folders, which would churn paths that Steps 3 and 6 depend on.

## Implementation order

The order keeps the checks runnable at each point, so a mistake shows up where it happened:

1. **Tracked files**: run `git rm --cached` and extend `.gitignore` (R5). Do this first, so
   installing later doesn't drag `node_modules` into the diff.
2. **Package manager**: add the workspace, delete the npm lock files, add `.nvmrc` and
   `engines`, update the scripts, run `pnpm install`, and commit the lock file (R4).
3. **Build fix**: remove the unused import (R1). `pnpm build` passes.
4. **Type check**: delete the starter leftovers, scope `tsconfig.json`, and add the extension
   type check (R2). `pnpm typecheck` passes.
5. **Debug code**: remove the `#region agent log` blocks and unused imports (R3). Re-run the
   type check and build.
6. **Old deploy paths and leftovers** (R6, R7).
7. **Launch config and README** (R8, FR-005).
8. **Validate**: run [quickstart.md](./quickstart.md) end to end on a fresh clone.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| A developer's old `node_modules` from npm confuses pnpm | The README says to delete `node_modules` folders before the first `pnpm install` |
| Removing the `catch`-block file log hides server errors | `console.error` stays, and Step 5 adds request logging |
| `.claude/worktrees` untracking affects active worktrees | `--cached` removes only the gitlink records. Worktree folders and their branches are untouched. |
| Dependency ranges resolve to newer minors than the old npm lock file | Run the smoke test in quickstart; the build and type check catch API breaks |

## Complexity Tracking

No violations to justify.
