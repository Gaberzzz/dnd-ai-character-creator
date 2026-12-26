# Feature Specification: CI Merge Gate

**Feature Branch**: `claude/speckit-specify-step-2-c7189b`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "step 2 from docs/production-plan.md" — CI merge gate: every pull
request into `master` runs the same checks automatically, and GitHub refuses to merge until they
pass, as in Tubigan.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are the developers and maintainers of the D&D AI Character
Creator. Players benefit indirectly: changes that break the type check, the style rules, the
tests or the build can no longer reach `master`, and so can't reach production once Step 3
deploys from it.

### User Story 1 - A broken pull request can't be merged (Priority: P1)

A developer opens a pull request into `master` that contains a type error, a style-rule error or
a failing test. The automatic check runs, shows red on the pull request, and GitHub blocks the
merge button, for every contributor including the repository owner.

**Why this priority**: This is the whole point of the step. Today nothing checks a change before
it reaches `master`, and every later production step depends on `master` staying releasable.

**Independent Test**: Open three throwaway pull requests, one with a deliberate type error, one
with a deliberate lint error and one with a deliberately failing test, and try to merge each.

**Acceptance Scenarios**:

1. **Given** branch protection is on for `master`, **When** a pull request contains a type
   error, **Then** the `ci` check fails and the pull request can't be merged.
2. **Given** branch protection is on, **When** a pull request contains a lint error, **Then** the
   `ci` check fails and the pull request can't be merged.
3. **Given** branch protection is on, **When** a pull request makes a test fail, **Then** the
   `ci` check fails and the pull request can't be merged.
4. **Given** branch protection is on, **When** a pull request breaks the app build or the
   Owlbear extension build, **Then** the `ci` check fails and the pull request can't be merged.
5. **Given** branch protection is on, **When** someone tries to push straight to `master`
   without a pull request, **Then** GitHub refuses the push, including for administrators.

---

### User Story 2 - A clean pull request goes green (Priority: P1)

A developer opens a pull request that passes every check. The `ci` check turns green within a
few minutes and the pull request can be merged.

**Why this priority**: A gate that is red on clean work gets switched off. The gate is only
useful if `master` itself passes it and a clean change merges without fuss.

**Independent Test**: Open a pull request that only changes documentation, and watch the check
finish and the merge button become available.

**Acceptance Scenarios**:

1. **Given** the current `master` with this feature merged, **When** a pull request with no
   problems is opened, **Then** the `ci` check passes and the pull request can be merged.
2. **Given** a pull request is updated with a new commit, **When** the commit is pushed, **Then**
   the check runs again on the new commit, and the merge rule uses the latest result.
3. **Given** a pull request from a fork, **When** the check runs, **Then** it runs with read-only
   access and no secrets, and still reports pass or fail.

---

### User Story 3 - The same checks run locally with one command each (Priority: P2)

Before opening a pull request, a developer runs the same checks on their own machine, using the
commands the README lists, and gets the same result the automatic check will give.

**Why this priority**: Developers should find problems before CI does. It also means a failure
in CI can be reproduced locally.

**Independent Test**: On a fresh clone, run each command from the README's checks section and
compare the results with the `ci` check on the same commit.

**Acceptance Scenarios**:

1. **Given** a fresh clone after install, **When** the developer runs the README's lint command,
   **Then** it reports zero problems on `master`.
2. **Given** a fresh clone, **When** the developer runs the format command, **Then** it rewrites
   files to the project's style; a check-only form reports files that aren't formatted without
   changing them.
3. **Given** a fresh clone, **When** the developer runs the test command, **Then** every test
   passes on `master`.
4. **Given** a fresh clone, **When** the developer runs the one-line "run every check" command
   from the README, **Then** it runs the same checks as CI, in the same order, and stops at the
   first failure.

---

### User Story 4 - Tests catch the parts that break quietly (Priority: P2)

A developer changes code in one of the areas that fail without an obvious error: loading old
saved characters, dice rolls, the PDF field mapping, the shared-roll input checks, or the
character endpoint's missing-key answer. A test fails and names what broke.

**Why this priority**: These areas fail silently. An old saved character that no longer loads,
or a PDF field that is filled with the wrong value, isn't caught by the type check or the build.

**Independent Test**: For each area, make a small deliberate change that breaks its behaviour,
and check that at least one test fails.

**Acceptance Scenarios**:

1. **Given** a saved character in an older format, **When** it is loaded through the migration,
   **Then** the result has the current shape, keeps the player's data, and the tests confirm it.
2. **Given** a dice expression such as `2d6+3`, **When** it is rolled, **Then** the tests confirm
   the total is the sum of the dice plus the modifier, each die is within its range, and an
   invalid expression is refused.
3. **Given** a character, **When** its PDF field values are built, **Then** the tests confirm
   that named fields (for example name, class, ability scores and modifiers) get the expected
   values.
4. **Given** a shared-roll submission that is missing its id, timestamp or total, or whose body
   isn't valid JSON, **When** it is sent, **Then** it is answered with 400 and isn't stored.
5. **Given** a character request without an OpenRouter key, **When** it is sent, **Then** it is
   answered with 400 and no call is made to OpenRouter.

---

### User Story 5 - Known security advisories don't ship (Priority: P3)

A maintainer relies on the check to refuse a change when a production dependency has a known
high or critical security advisory.

**Why this priority**: The app will soon be public on the internet (Step 3), so its runtime
dependencies matter. It ranks below the others because advisories change outside the project's
control and are rarer than ordinary mistakes.

**Independent Test**: Run the dependency audit on `master` and check that it passes; check that
the `ci` check includes it.

**Acceptance Scenarios**:

1. **Given** `master` with this feature merged, **When** the dependency audit runs for production
   dependencies at the high level, **Then** it passes, because every such advisory was fixed.
2. **Given** a new high advisory is published for a production dependency, **When** the next
   pull request's check runs, **Then** the check fails and names the advisory.

### Edge Cases

- **A new advisory blocks unrelated work**: an advisory published overnight turns every pull
  request red. The fix is a dependency update in its own pull request. The README's checks
  section says so, and that the audit covers production dependencies only.
- **An advisory has no fix yet**: the README documents how to record a reviewed, time-limited
  exception, rather than turning the audit off.
- **Formatting the whole codebase for the first time** creates a large change: it lands as its
  own commit, separate from the lint fixes and the tests, so review stays readable.
- **Existing lint errors**: they are fixed in code, not hidden by switching rules off or adding
  blanket ignores. A rule may be relaxed only with a one-line reason in the config.
- **Code that calls the network or the clock**: tests don't call OpenRouter, the D&D 5e API or
  any other outside service, and don't depend on the time of day. Random dice results are tested
  by range and by a fixed random source, so tests never fail at random.
- **The Owlbear extension**: it is linted, formatted, type checked and built along with the app,
  so a change to it can't break the gate unseen.
- **Generated and built files** (React Router's generated types, build output, `public/obr/`,
  the lock file) are left out of lint and format.
- **Lock file out of date**: a pull request that changes dependencies without updating the lock
  file fails the install step of the check.
- **A check takes too long or hangs**: the check has a time limit, so a stuck run fails instead
  of blocking the pull request forever.
- **Old saved characters**: test data for the migration includes at least one character saved in
  each older format the migration handles.

## Requirements *(mandatory)*

### Functional Requirements

**Style checks**

- **FR-001**: The project MUST have a lint command, `pnpm lint`, that checks the app and the
  Owlbear extension for code problems (TypeScript-aware rules) and exits with failure when it finds any.
- **FR-002**: The project MUST have a format command, `pnpm format`, that rewrites files to one
  shared style, and a check-only form that fails when a file isn't formatted. The lint and format
  setup MUST match Tubigan's.
- **FR-003**: `master` MUST pass the lint command and the format check with zero problems once
  this feature is merged. Existing problems are fixed in code; any relaxed rule carries a written
  reason.

**Tests**

- **FR-004**: The project MUST have a test command, `pnpm test`, that runs every test once and
  exits with failure if any test fails.
- **FR-005**: Tests MUST cover the migration of saved characters: each older format the migration
  handles loads into the current shape without losing the player's data, and a character already
  in the current shape is unchanged.
- **FR-006**: Tests MUST cover the dice roller: totals, modifiers, the range of each die, and the
  refusal of invalid expressions.
- **FR-007**: Tests MUST cover the PDF field mapping: a sample character produces the expected
  values for its main fields.
- **FR-008**: Tests MUST cover the shared-roll input checks: a submission without an id, a
  timestamp or a total is answered with 400 and isn't stored, and a valid one is stored and
  returned.
- **FR-009**: A shared-roll submission whose body isn't valid JSON MUST be answered with 400, not
  a server error, and a test MUST cover it.
- **FR-010**: Tests MUST cover the character endpoint answering 400 when no OpenRouter key is
  given, without calling OpenRouter.
- **FR-011**: Tests MUST NOT call any outside service and MUST give the same result on every run.

**Automatic check**

- **FR-012**: Every pull request into `master`, and every push to `master`, MUST run one
  automatic check named `ci`.
- **FR-013**: The `ci` check MUST install dependencies from the lock file without changing it,
  using the Node version the project pins, and MUST fail if the lock file is out of date.
- **FR-014**: The `ci` check MUST then run, in order, and fail at the first failure: the type
  check, lint, format check, tests, the app build, the Owlbear extension build, and the audit of
  production dependencies at the high level.
- **FR-015**: The `ci` check MUST have read-only access to the repository, MUST use no secrets,
  and MUST NOT deploy anything.
- **FR-016**: The `ci` check MUST have a time limit, and a newer push to the same pull request
  MUST cancel a run that is still going on an older commit.

**Security advisories**

- **FR-017**: `master` MUST pass the production dependency audit at the high level once this
  feature is merged, with each advisory fixed by updating or replacing the dependency.

**Documentation**

- **FR-018**: The README MUST have a "Checks" section that lists the lint, format, test, type
  check and build commands, and one command that runs every check the way CI does.
- **FR-019**: The README's checks section MUST say what to do when the audit fails for an
  advisory that has no fix yet.

**Merge rule**

- **FR-020**: `master` MUST be protected so that changes arrive only through a pull request, the
  `ci` check must pass before merging, the branch must be up to date with `master` before
  merging, and nobody, administrators included, can bypass the rule. This is set by hand in
  GitHub's settings, and the steps are written down in the README (and later in the runbook,
  Step 7).

### Key Entities

- **Check**: the automatic run named `ci` on a pull request or a push to `master`. It has a
  result (pass or fail) per commit, and the steps it ran with their output.
- **Merge rule**: the protection on `master` that requires a pull request and a passing `ci`
  check, with no bypass.
- **Test suite**: the tests for the five quiet-failure areas, with their fixed sample data (old
  saved characters, a sample character for the PDF, roll submissions).
- **Audit exception**: a reviewed, dated note that lets one advisory without a fix pass the
  audit until a stated date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Three test pull requests, one with a type error, one with a lint error and one with
  a failing test, each show `ci` red and can't be merged: 3 out of 3 blocked.
- **SC-002**: A clean pull request shows `ci` green and can be merged, and the check finishes in
  under 10 minutes.
- **SC-003**: A direct push to `master` without a pull request is refused, for the repository
  owner too.
- **SC-004**: On `master`, lint, the format check, the type check, the tests, both builds and the
  production audit at the high level report zero failures.
- **SC-005**: For each of the five quiet-failure areas, a deliberate breaking change makes at
  least one test fail: 5 out of 5 caught.
- **SC-006**: Running the test command 10 times in a row on the same commit gives the same result
  every time.
- **SC-007**: A developer on a fresh clone can run every check with the one command from the
  README, and gets the same pass or fail result as `ci` on the same commit.

## Assumptions

- Step 1 (repo cleanup) is merged first: a fresh clone installs with pnpm, and the type check and
  both builds already pass.
- The tools are already chosen by the production plan to match Tubigan: ESLint with
  typescript-eslint, Prettier, Vitest and GitHub Actions, with the workflow copied from Tubigan's
  `.github/workflows/ci.yml`. This spec doesn't revisit that choice.
- The production plan's list of CI steps doesn't name a format check. It's added here, because a
  format command that nothing enforces drifts. The "branch up to date before merging" setting is
  added for the same reason: the check must have passed against the current `master`.
- The check named `ci` is the one that branch protection requires; it is one job, so there is
  one name to require.
- The merge rule is set by hand by the repository owner in GitHub's settings. It can't be
  committed to the repo, so the "done" check for it is the test pull requests in SC-001 and
  SC-003.
- The repository is public, so the automatic check runs for free.
- Pull requests from forks get the same check, with read-only access and no secrets.
- Turning a shared-roll submission with an invalid body from a server error into a 400 is a small
  fix in scope, because the step covers "the `/api/rolls` input checks".
- The audit covers production dependencies only. Advisories in development-only tools don't
  block a merge.
- No automatic deploys come from CI; releases stay manual (Step 3), as in Tubigan.
- Test coverage targets and tests for the user interface are out of scope; this step adds a
  first set of tests for the five named areas, and later steps add their own.
