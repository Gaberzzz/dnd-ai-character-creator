# Feature Specification: Repo Cleanup

**Feature Branch**: `claude/speckit-specify-step-1-d88379`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "step 1 from docs/production-plan.md" — Repo cleanup: a clean checkout installs with one command, starts, builds and typechecks with no errors, and holds only source files. Every later production step needs this.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are the developers and maintainers of the D&D AI Character
Creator, and the automated merge check that Step 2 adds. Players see no change, except that the
app keeps working exactly as it does today.

### User Story 1 - Fresh checkout runs the app (Priority: P1)

A developer clones the repository on a machine that has never had it, runs one install command
and one start command, and the character generator opens in the browser and works.

**Why this priority**: Today a fresh install does not start because the app depends on a package
that is not declared. Nothing else in the production plan can be built or checked until a new
copy of the repo runs.

**Independent Test**: On a clean machine (or a fresh clone in an empty folder with no cached
packages), run the documented install and start commands and open the local address.

**Acceptance Scenarios**:

1. **Given** a fresh clone with nothing installed, **When** the developer runs the documented
   install command and then the start command, **Then** the character generator opens at
   `http://localhost:5173` with no errors in the browser console.
2. **Given** the app is running locally, **When** the developer generates a character with their
   own OpenRouter key and opens the character sheet, **Then** it behaves as it did before the
   cleanup (generation, character sheet, dice rolls, PDF export).
3. **Given** a fresh clone, **When** the developer reads the README's "Getting Started"
   section, **Then** every command it lists works as written, with the one package manager the
   project uses.

---

### User Story 2 - Builds and type checks pass (Priority: P1)

A developer, or the CI check that comes in Step 2, runs the production build and the type check
on a clean checkout, and both finish with no errors.

**Why this priority**: The type check fails today with 24 errors, so a CI gate cannot go green.
This is the direct prerequisite for Step 2.

**Independent Test**: On a fresh clone after install, run the type check and the build, and read
the exit status and output.

**Acceptance Scenarios**:

1. **Given** a fresh clone after install, **When** the type check runs, **Then** it reports zero
   errors and exits successfully.
2. **Given** a fresh clone after install, **When** the production build runs, **Then** it
   finishes successfully.
3. **Given** the Owlbear extension in the same repo, **When** its build command runs, **Then** it
   still builds successfully.

---

### User Story 3 - The repository holds only source files (Priority: P2)

A maintainer lists the files git tracks and sees only source, configuration and documentation:
no installed packages, no temporary folders from tools, no debug logs, and no leftovers from old
hosting setups.

**Why this priority**: Git tracks about 2,966 files today, most of which do not belong there.
That slows clones, clutters reviews, and confuses which hosting setup is real before Step 3
picks one. It does not block running the app, so it comes after Stories 1 and 2.

**Independent Test**: On a fresh clone, list tracked files and search them for the patterns that
must be gone; check that the ignore rules stop those files from coming back.

**Acceptance Scenarios**:

1. **Given** a fresh clone, **When** the maintainer lists tracked files matching `tmpclaude` or
   `node_modules`, **Then** nothing is printed.
2. **Given** a developer runs the app and its tools locally, **When** temporary tool folders or
   installed packages appear in the working copy, **Then** git does not offer to add them.
3. **Given** a fresh clone, **When** the maintainer looks for the old deploy paths (GitHub Pages
   scripts and dependency, the Vercel config, the Docker files), **Then** none remain, and the
   README does not mention them.
4. **Given** a fresh clone, **When** the maintainer looks for lock files, **Then** there is
   exactly one, a pnpm lock file at the root.

---

### User Story 4 - No debug code or hidden side effects (Priority: P2)

A maintainer reviewing the server and the generator finds no code that sends data to a local
debug collector or writes files to disk.

**Why this priority**: The debug calls send request details to an address that only existed on
one developer's machine, and the file write would fail on the serverless host chosen in Step 3.
The production rule "logs never hold prompts, characters or keys" also cannot hold while they
remain.

**Independent Test**: Search the source for the debug collector address and for file-system
writes, and generate a character while watching outgoing network requests.

**Acceptance Scenarios**:

1. **Given** the cleaned source, **When** the maintainer searches it for `127.0.0.1:7242`,
   **Then** there are no matches.
2. **Given** the cleaned source, **When** the maintainer searches the app code for writes to the
   file system, **Then** there are none.
3. **Given** the app is running locally, **When** a character is generated, **Then** the browser
   and the server make no request to any local debug address, and no `.cursor/debug.log` file is
   created or changed.

---

### User Story 5 - Local preview works on Linux and Windows (Priority: P3)

A developer on Linux or on Windows starts the local preview from the editor's launch
configuration, and it starts the dev server.

**Why this priority**: The current launch configuration only works on Windows. It is a
convenience, not a blocker.

**Independent Test**: Start the preview from the launch configuration on Linux and on Windows.

**Acceptance Scenarios**:

1. **Given** a Linux machine with the project installed, **When** the developer starts the
   preview from the launch configuration, **Then** the dev server starts on port 5173.
2. **Given** a Windows machine with the project installed, **When** the developer does the same,
   **Then** the dev server starts on port 5173, or the README states the one difference and how
   to handle it.

---

### Edge Cases

- A developer already has an older working copy with npm-installed packages: the README says to
  delete the old installed packages before the first install with the new package manager.
- A developer uses a different Node version than the project's pinned one: the pinned version
  is declared in a file that version managers read, and the README names it.
- A file that looks unused is actually read at run time or build time: before removing any
  candidate file or folder, its references are searched for, and the app is built and run after
  the removal.
- Fixing a type error changes behaviour: type fixes keep the app's observable behaviour the same
  (Story 1, scenario 2 is re-run after the fixes).
- Other tracked files that do not belong in git turn up during the work, such as the tracked
  `.cursor/debug.log`, the tracked `.claude/worktrees/` entries, and personal editor settings
  like `.claude/settings.local.json`: they are untracked and ignored the same way.
- The Owlbear extension has its own packages and an older React version: as a workspace
  package it keeps its own versions, and the root install installs it too.
- Removing files from tracking must not delete a developer's own local copies of ignored files,
  such as `.dev.vars`.

## Requirements *(mandatory)*

### Functional Requirements

**Install and run**

- **FR-001**: Every package the app imports MUST be declared as a dependency, so a fresh install
  is complete. In particular, the root layout's routing import MUST come from the routing package
  the app already declares (`react-router`), not the undeclared `react-router-dom`.
- **FR-002**: The project MUST use exactly one package manager, pnpm 9, and declare it so that
  tools pick it up automatically.
- **FR-003**: The project MUST pin Node 22 in a version file that common Node version managers
  read (`.nvmrc`).
- **FR-004**: The repository MUST contain exactly one pnpm lock file, at the root, covering the
  app and the Owlbear extension, and no npm lock files.
- **FR-005**: The README's "Getting Started" section MUST list the prerequisites (Node and pnpm
  versions) and the install, start, build and type check commands, all using pnpm.

**Checks pass**

- **FR-006**: The type check MUST finish with zero errors on a fresh checkout.
- **FR-007**: The production build MUST succeed on a fresh checkout.
- **FR-008**: The Owlbear extension build MUST still succeed, run through the project's package
  manager.
- **FR-009**: Fixing type errors MUST NOT change what the app does for players: character
  generation, the character sheet, dice rolls, shared rolls and PDF export behave as before.

**Tracked files**

- **FR-010**: Git MUST stop tracking the `tmpclaude-*-cwd` folders and
  `owlbear-extension/node_modules`, and the ignore rules MUST keep them out in future.
- **FR-011**: Git MUST stop tracking other files that are tool output or personal settings found
  during the work (at least `.cursor/debug.log` and the `.claude/worktrees/` entries), and the
  ignore rules MUST keep them out.
- **FR-012**: The old deploy paths MUST be removed: the GitHub Pages dependency and its
  `homepage`, `predeploy` and `deploy` entries, the Vercel config, the Dockerfile and its ignore
  file, and `public/404.html` if only GitHub Pages used it.
- **FR-013**: `my-react-router-app/` and the root `field-attributes.json` MUST be removed;
  nothing in the app, its build or its documentation reads them. The `/form-field-extractor`
  page MUST stay, because it is how the PDF template's field names are re-read if the
  character sheet PDF changes.
- **FR-014**: The project MUST have a name that matches this app, rather than the starter
  template's `my-react-router-app`.

**Debug code**

- **FR-015**: The app MUST NOT contain any call to the local debug collector at
  `127.0.0.1:7242`, in the server or in the browser code.
- **FR-016**: The app MUST NOT write files to disk, including the write to `.cursor/debug.log`.

**Local preview**

- **FR-017**: The editor launch configuration MUST start the dev server on Linux and on Windows,
  or the README MUST state the platform difference and what to do on each.

**Owlbear extension packaging**

- **FR-018**: The Owlbear extension MUST be a workspace package of the main project, so one
  install at the root installs both the app and the extension, with one shared lock file. The
  extension build MUST run through the workspace from the root, and the extension MAY keep its
  own React version.

### Key Entities

- **Tracked file set**: the files git stores for the project. After this feature it holds only
  source, configuration, documentation and lock files.
- **Ignore rules**: the patterns that keep installed packages, build output, tool temp folders,
  debug logs, local secrets and personal settings out of git.
- **Workspace**: the main app and the Owlbear extension as two packages of one project. Each
  has its own dependency list; they share one install and one lock file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer on a fresh clone reaches a working character generator in the browser
  with exactly two commands (install, then start), and the browser console shows zero errors.
- **SC-002**: The type check reports 0 errors (a fresh install today shows 2; see research.md R2) and the production build succeeds,
  both on a fresh clone.
- **SC-003**: Listing tracked files that match `tmpclaude` or `node_modules` prints 0 lines, and
  the total tracked file count drops from about 2,966 to under 200.
- **SC-004**: Searching the source for `127.0.0.1:7242` and for file-system writes returns 0
  matches.
- **SC-005**: The repository has 0 npm lock files and 0 references to GitHub Pages, Vercel or
  Docker in its scripts, config or README.
- **SC-006**: Every command in the README's "Getting Started" section succeeds when run as
  written on a fresh clone, on Linux.
- **SC-007**: After the cleanup, a manual run-through of the main flow (generate a character,
  open the sheet, roll dice, export a PDF) works the same as before it.

## Assumptions

- The audience is the project's developers and its future CI check; players see no difference.
- pnpm 9 and Node 22 are already decided by the production plan, to match Tubigan; this spec
  does not revisit that choice.
- Adding lint, tests or CI is out of scope (Step 2), as are new features and any hosting change
  (Step 3).
- `public/404.html` exists only for GitHub Pages' single-page-app routing; it is removed unless a
  search shows anything else uses it.
- `.claude/settings.local.json` holds one developer's personal permissions and is untracked and
  ignored; the shared `.claude/launch.json` and the Spec Kit skills stay tracked.
- The `.dev.vars` local secrets file from the production plan is added to the ignore rules now,
  even though Step 3 is what creates it, so no secret can be committed by accident.
- Removing a file from git tracking is done without deleting it from developers' working
  copies when it is an ignored local file.
- `/form-field-extractor` stays as a developer tool; hiding it from players, if wanted, belongs
  to Step 3.
- The 24 type errors are fixed in the code, not hidden by loosening the type checker's settings
  or adding blanket ignores.
