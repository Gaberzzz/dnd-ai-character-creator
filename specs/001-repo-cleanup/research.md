# Research: Repo Cleanup

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-25

The findings below come from a scratch copy of `HEAD` (`4b6d2a4`) installed and built with
Node 22.23.1 and pnpm 9.15.9. Each fix was tried in that copy before being written down here.

## R1. What actually breaks a fresh install

**Finding.** On a fresh install, `pnpm build` fails:
`Rollup failed to resolve import "react-router-dom" from "app/root.tsx"`. Line 9 of
`app/root.tsx` imports `createBrowserRouter` and `RouterProvider` from `react-router-dom`, and
**neither is used** anywhere in the file. The app runs in React Router framework mode, where
`root.tsx` exports `Layout`/`App` and does not create its own router.

**Decision.** Delete the unused import line, rather than switching it to `react-router`.

**Rationale.** It fixes FR-001 with no change in behaviour. Switching the import would keep two
unused names.

**Alternatives considered.** Adding `react-router-dom` as a dependency was rejected: React
Router 7 folds it into `react-router`, and the spec says to drop it.

## R2. The "24 TypeScript errors"

**Finding.** A fresh install of `HEAD` gives **2** errors, not 24 (5 if the Owlbear extension's
packages aren't installed):

| File | Error | Cause |
| ---- | ----- | ----- |
| `app/root.tsx:9` | TS2307 `react-router-dom` | Undeclared, unused import (R1) |
| `app/routes/home.tsx:1` | TS2307 `./+types/home` | Leftover starter route, not in `app/routes.ts`, so no types are generated for it |
| `owlbear-extension/**` (3) | TS2307 `@owlbear-rodeo/sdk`, `@vitejs/plugin-react` | The root `tsconfig.json` includes `**/*`, so it checks the extension, whose packages aren't installed |

The 24 in the production plan was most likely measured in the main checkout. There, the root
`tsconfig.json`'s `include: ["**/*"]` also picks up full copies of `app/` inside
`.claude/worktrees/*`, plus the extension.

**Decision.**

1. Remove the unused import (R1).
2. Delete the starter leftovers `app/routes/home.tsx` and `app/welcome/` (`welcome.tsx` and two
   logos). Nothing routes to or imports them.
3. Give the root `tsconfig.json` an `exclude` list: `owlbear-extension`, `.claude`, `build`,
   `node_modules`. The extension keeps its own `tsconfig.json`, and its `build` script already
   runs `tsc`.
4. Make the root `typecheck` script check the extension too, so one command covers both projects.

**Rationale.** After steps 1–3 in the scratch copy, `pnpm typecheck` reports 0 errors. The
checker stays strict, as the spec's last assumption requires, and the checks no longer depend
on stray folders in a developer's checkout.

**Alternatives considered.** Converting `home.tsx` into a real route was rejected: the index
route is already `character-generator.tsx`.

## R3. Debug code to remove

**Finding.** Debug code sits in 12 `// #region agent log` … `// #endregion` markers:

- `app/routes/api.character.tsx`: five `fetch('http://127.0.0.1:7242/ingest/…')` calls (lines
  ~236, 246, 424, 477, 602), and in the `catch` block (~590–600) an `appendFileSync` to
  `.cursor/debug.log`. It imports `appendFileSync, mkdirSync` from `fs` and `join` from `path`.
- `app/hooks/useCharacterGenerator.ts`: one `fetch('http://127.0.0.1:7242/…')` (~line 110).

**Decision.** Delete every `#region agent log` block and the `fs`/`path` imports they used.
Keep the existing `console.error("❌ API Error:", error)` and the 500 response.

**Rationale.** FR-015 and FR-016. The file write would also fail on Workers (Step 3), and the
fetches send request details off the machine.

## R4. One package manager, and a workspace for the extension

**Finding.**
- Root `package.json` already declares `"packageManager": "pnpm@9.15.9+sha512…"`, so Corepack
  picks pnpm 9 automatically.
- There are two npm lock files: `package-lock.json` and `owlbear-extension/package-lock.json`.
- `build:obr` runs `cd owlbear-extension && npm run build`.
- The extension (`dnd-character-creator-owlbear`) uses React 18 and its own `vite ^6.4.1`.

**Decision.**
- Add a `pnpm-workspace.yaml` with `packages: [owlbear-extension]`.
- Delete both npm lock files, and commit one root `pnpm-lock.yaml`.
- Change `build:obr` to `pnpm --filter dnd-character-creator-owlbear build`.
- Add `.nvmrc` with `22`, and `"engines": { "node": ">=22 <23" }` in the root `package.json`.

**Rationale.** Tried in the scratch copy: one `pnpm install` at the root installed both
packages and wrote one `pnpm-lock.yaml`. `typecheck`, `build` and `build:obr` all passed. pnpm
keeps React 18 for the extension and React 19 for the app, each under its own package.

**Alternatives considered.** A separate project with its own pnpm lock file was rejected by the
user in clarification (FR-018).

## R5. Tracked files that don't belong

**Finding.** `git ls-files` lists 2,966 files:

- 49 under `tmpclaude-*-cwd/`;
- 2,810 under `owlbear-extension/node_modules/`;
- `.cursor/debug.log`;
- three `.claude/worktrees/*` gitlinks;
- `.claude/settings.local.json`;
- `.DS_Store` is already ignored.

The current `.gitignore` covers only `.DS_Store`, `/node_modules/`, `/.react-router/`,
`/build/` and `/public/obr/`.

**Decision.** Run `git rm -r --cached` on the paths above, then delete the `tmpclaude-*`
folders from disk (they're empty tool temp folders). Extend `.gitignore` with:

```text
node_modules/
tmpclaude-*/
.cursor/
.claude/worktrees/
.claude/settings.local.json
.dev.vars
.env*
```

`node_modules/`, without the leading slash, also covers the extension's packages.

**Rationale.** FR-010 and FR-011. `--cached` leaves developers' local files in place (spec edge
case). After the cleanup, about 100 files remain tracked, under the SC-003 target of 200.

## R6. Old deploy paths

**Finding.** These files and entries exist only for GitHub Pages, Vercel or Docker:

- `homepage`, `predeploy` and `deploy` in `package.json`;
- the `gh-pages` dev dependency;
- `vercel.json`, `Dockerfile` and `.dockerignore`;
- `public/404.html`, the GitHub Pages single-page-app redirect page;
- the README's "Docker Deployment" section and its second, template "Getting Started" (lines
  ~127–190).

`start` (`react-router-serve`) is the local production-server check, not a deploy path.

**Decision.** Delete all of the above, keep `start`, and rename the package to
`dnd-ai-character-creator` (FR-014).

## R7. Leftover data files

**Finding.** Nothing reads `my-react-router-app/` (it holds only `field-attributes.json`) or the
root `field-attributes.json`. `/form-field-extractor` reads the PDF in the browser, not these
files.

**Decision.** Delete both. Keep `/form-field-extractor` (FR-013).

## R8. Launch configuration on Linux and Windows

**Finding.** `.claude/launch.json` runs `cmd /c npm run dev`, which only works on Windows. On
Windows, spawning `pnpm` without a shell fails, because the binary there is `pnpm.cmd`.

**Decision.** Use two configurations:

- `dnd-app`: `pnpm` with `["dev"]`, for Linux and macOS;
- `dnd-app-windows`: `cmd` with `["/c", "pnpm", "dev"]`.

Both use port 5173. Add one line to the README saying which name to use on each platform.

**Rationale.** FR-017. This avoids a wrapper script.

## R9. Left alone on purpose

- `vite.config.ts` keeps its `Access-Control-Allow-Origin: *` and its `server.fs.allow` reaching
  three folders up, for worktrees. CORS is Step 6, and `fs.allow` only affects the dev server.
- No lint, tests or CI (Step 2), and no Workers config (Step 3).
