# Contract: Developer and CI commands

These are the commands that developers, the README and the Step 2 CI job depend on. After this
feature each one MUST behave as listed, from the repo root, on a fresh clone with Node 22 and
Corepack enabled. Later steps may add commands. Changing or removing one of these is a breaking
change for CI.

| Command | Does | Success | Spec |
| ------- | ---- | ------- | ---- |
| `pnpm install` | Installs the app and the Owlbear extension (workspace) from the root `pnpm-lock.yaml` | Exit 0. No files change in `git status` except ignored folders. | FR-001, FR-002, FR-004, FR-018 |
| `pnpm install --frozen-lockfile` | Same; this is the form CI uses | Exit 0. Fails if `package.json` and the lock file disagree. | FR-004 |
| `pnpm dev` | Starts the dev server | Serves the character generator at `http://localhost:5173`, with no browser console errors | SC-001 |
| `pnpm typecheck` | `react-router typegen`, `tsc` for the app, then the extension's `typecheck` | Exit 0, 0 errors | FR-006, SC-002 |
| `pnpm build` | Production build of the app into `build/` | Exit 0 | FR-007, SC-002 |
| `pnpm build:obr` | Builds the extension into `public/obr/` through the workspace filter | Exit 0 | FR-008 |
| `pnpm start` | Serves `build/` with `react-router-serve` (local production check) | Serves on port 3000 | — |

**Removed:** `pnpm deploy` and `predeploy` (GitHub Pages). `deploy:staging`, `deploy:prod` and
`rollback:prod` arrive in Step 3.

**Editor launch configurations** (`.claude/launch.json`):

| Name | Platform | Runs | Port |
| ---- | -------- | ---- | ---- |
| `dnd-app` | Linux, macOS | `pnpm dev` | 5173 |
| `dnd-app-windows` | Windows | `cmd /c pnpm dev` | 5173 |
