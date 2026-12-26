# Quickstart: Validate the CI merge gate

How to prove the feature works. Commands are in
[contracts/check-commands.md](./contracts/check-commands.md).

## Prerequisites

- Step 1 merged; Node 22 and pnpm 9 (see the README).
- Push access to the GitHub repo, and admin access to set branch protection.

## 1. Local checks pass on a fresh clone (Story 3, SC-004, SC-007)

```bash
git clone <repo> dnd-check && cd dnd-check && pnpm install --frozen-lockfile
```

```bash
pnpm check
```

**Expected**: every step passes, and the command exits with status 0. The audit may print
moderate advisories, but it still passes.

## 2. Tests are repeatable (SC-006)

```bash
for i in $(seq 10); do pnpm test --silent || echo FAIL; done
```

**Expected**: no `FAIL` lines.

## 3. Tests catch each quiet failure (Story 4, SC-005)

Make one change at a time, run `pnpm test`, check that it fails, and then revert:

| Break | Expected failing test |
| ----- | --------------------- |
| In `characterMigration.ts`, drop `parseInt` on the level | `characterMigration.test.ts` |
| In `diceRoller.ts`, `rollDice` returns `Math.floor(Math.random() * sides)` (drop the `+ 1`) | `diceRoller.test.ts` |
| In `pdfFieldMapping.ts`, map `data.STR` from `dexterity` | `pdfFieldMapping.test.ts` |
| In `api.rolls.tsx`, remove the `!roll.id` check | `api.rolls.test.ts` |
| In `api.character.tsx`, remove the missing-key `return` | `api.character.test.ts` |

## 4. CI runs and goes green (Story 2)

Open this feature's own pull request. **Expected**: the `ci` check runs every step from §1 and
passes within 10 minutes (SC-002).

## 5. Turn on branch protection (FR-020)

After `ci` has run once: GitHub → Settings → Branches → add a rule for `master`, with the
settings in [data-model.md § Merge rule](./data-model.md#merge-rule-branch-protection-on-master).
Then merge the feature's pull request through the normal merge button.

## 6. Broken pull requests are blocked (Story 1, SC-001)

Make three throwaway branches from `master`, open a pull request for each, and close them
without merging afterwards:

| Branch | Change | Expected |
| ------ | ------ | -------- |
| `gate-test-type` | `const n: number = "x";` in any `app/` file | `ci` fails at typecheck; merge blocked |
| `gate-test-lint` | `let unused: any;` in any `app/` file | `ci` fails at lint; merge blocked |
| `gate-test-test` | `expect(1).toBe(2)` in a test | `ci` fails at test; merge blocked |

## 7. Direct pushes are refused (SC-003)

```bash
git commit --allow-empty -m "gate test" && git push origin HEAD:master
```

**Expected**: GitHub rejects the push ("protected branch"), including for the repo owner. Then
run `git reset --hard HEAD~1` locally to drop the commit.

## 8. Rolls endpoint input checks (FR-009)

With `pnpm dev` running:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Content-Type: application/json' -d 'nope' http://localhost:5173/api/rolls
```

**Expected**: `400`. It was `500` before this feature.
