# Quickstart: Validate the repo cleanup

Run this after implementation, on a **fresh clone of the feature branch** in an empty folder. It
proves every Success Criterion in [spec.md](./spec.md). The commands are defined in
[contracts/dev-commands.md](./contracts/dev-commands.md).

## Prerequisites

- Node 22 (`nvm use` reads `.nvmrc`).
- Corepack enabled (`corepack enable`), so the `packageManager` field supplies pnpm 9.15.9.
- An OpenRouter key of your own, for the smoke test.

## 1. Install and check (SC-002, FR-008)

```bash
git clone <repo> dnd-check && cd dnd-check && git switch <feature-branch>
```

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm typecheck && pnpm build && pnpm build:obr
```

**Expect:** each command exits 0, and `typecheck` prints no `error TS` lines.

## 2. Tracked files (SC-003, SC-005, FR-004, FR-011)

```bash
git ls-files | grep -E 'tmpclaude|node_modules'
```

```bash
git ls-files | wc -l
```

```bash
git ls-files '*lock*' .cursor .claude/worktrees .claude/settings.local.json vercel.json Dockerfile .dockerignore public/404.html field-attributes.json my-react-router-app
```

```bash
git status --porcelain
```

**Expect:**
- The first command prints nothing.
- The count is under 200.
- The third command prints only `pnpm-lock.yaml`.
- `git status` is empty even after the installs and builds in step 1.

## 3. No debug code (SC-004)

```bash
git grep -nE '127\.0\.0\.1:7242|appendFileSync|writeFileSync|mkdirSync|from "fs"|from .node:fs.' -- app owlbear-extension/src
```

```bash
git grep -niE 'gh-pages|vercel|docker' -- package.json README.md
```

**Expect:** both print nothing.

## 4. Smoke test (SC-001, SC-007, FR-009)

```bash
pnpm dev
```

1. Open `http://localhost:5173`. The browser console shows no errors.
2. Enter your OpenRouter key and generate a character. The character sheet opens.
3. Roll an ability check. The roll appears in roll history.
4. Export the PDF. It downloads, with the fields filled.
5. Open `/form-field-extractor`. It still loads.
6. Watch the Network tab during generation: there is no request to `127.0.0.1:7242`.
7. Check that `.cursor/debug.log` was not created.

## 5. Launch configuration (FR-017)

- On Linux or macOS, start the `dnd-app` configuration. The dev server comes up on port 5173.
- On Windows, start `dnd-app-windows`. Same result.

## 6. README (SC-006, FR-005)

Follow the README's "Getting Started" exactly as written, in another fresh clone. Every
command succeeds.
