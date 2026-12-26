# Contract: Check commands

The root `package.json` scripts that developers and CI run. Every command exits with status 0
on success and a non-zero status on failure.

| Command | Runs | Changes files? | Used by CI |
| ------- | ---- | -------------- | ---------- |
| `pnpm typecheck` | Route type generation, then `tsc` for the app and tests, then the extension's typecheck (unchanged from Step 1) | Generated types only | yes |
| `pnpm lint` | `eslint .` over the app, the extension, the tests and the config files | no | yes |
| `pnpm format` | `prettier --write .` | yes | no |
| `pnpm format:check` | `prettier --check .`; lists unformatted files | no | yes |
| `pnpm test` | `vitest run`; every test, once, with no watch | no | yes |
| `pnpm build` | App production build (unchanged) | `build/` | yes |
| `pnpm build:obr` | Owlbear extension build (unchanged) | `public/obr/` | yes |
| `pnpm run audit` | `pnpm audit --prod --audit-level high` | no | yes |
| `pnpm check` | All of the CI commands above, in the same order, joined with `&&` | build output | no (CI lists the steps one by one) |

**Order** (CI and `pnpm check`): typecheck → lint → format:check → test → build → build:obr →
audit.

**Invariants**:

- `pnpm audit` (the built-in command) is different from `pnpm run audit` (the script). Docs and
  CI always use `pnpm run audit`.
- On `master`, every command in the table exits with status 0.
