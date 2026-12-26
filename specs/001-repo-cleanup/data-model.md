# Data Model: Repo Cleanup

This feature has no runtime data. Its "entities" are the repository's structure, as named in the
spec's Key Entities. Each comes with the rules that make it valid.

## Tracked file set

The files `git ls-files` lists.

| Rule | Check | From |
| ---- | ----- | ---- |
| No installed packages | `git ls-files \| grep node_modules` is empty | FR-010, SC-003 |
| No tool temp folders | `git ls-files \| grep tmpclaude` is empty | FR-010, SC-003 |
| No debug logs or personal settings | `git ls-files .cursor .claude/settings.local.json .claude/worktrees` is empty | FR-011 |
| No old deploy files | `vercel.json`, `Dockerfile`, `.dockerignore` and `public/404.html` are absent | FR-012 |
| No unread data files | `field-attributes.json` and `my-react-router-app/` are absent | FR-013 |
| One lock file | `git ls-files '*lock*'` lists only `pnpm-lock.yaml` | FR-004 |
| Size | `git ls-files \| wc -l` is under 200 | SC-003 |

**Stays tracked:** `app/`, `public/` (the PDFs and favicon), `owlbear-extension/` source and
config, `docs/`, `specs/`, `.specify/`, `.claude/skills/`, `.claude/launch.json`, and the root
config files.

## Ignore rules (`.gitignore`)

| Pattern | Keeps out |
| ------- | --------- |
| `.DS_Store` | macOS metadata (existing) |
| `node_modules/` | Installed packages at any depth, the extension's included (replaces `/node_modules/`) |
| `/.react-router/` | Generated route types (existing) |
| `/build/` | App build output (existing) |
| `/public/obr/` | Extension build output (existing) |
| `tmpclaude-*/` | Tool temp folders |
| `.cursor/` | Editor debug logs |
| `.claude/worktrees/` | Local worktrees |
| `.claude/settings.local.json` | Personal permissions |
| `.dev.vars`, `.env*` | Local secrets (production-plan rule) |

**Invariant:** after `pnpm install`, `pnpm build`, `pnpm build:obr` and `pnpm dev`,
`git status --porcelain` shows no new untracked files.

## Workspace

| Package | Path | Name | React | Lock |
| ------- | ---- | ---- | ----- | ---- |
| App (root) | `.` | `dnd-ai-character-creator` | 19 | shared root `pnpm-lock.yaml` |
| Owlbear extension | `owlbear-extension/` | `dnd-character-creator-owlbear` | 18 | shared root `pnpm-lock.yaml` |

**Rules:**

- `pnpm-workspace.yaml` lists `owlbear-extension`.
- The root `packageManager` field pins `pnpm@9.15.9`.
- `.nvmrc` holds `22`, and `engines.node` matches it.
- Each package keeps its own dependency versions; nothing is hoisted across them on purpose.
- The root `tsconfig.json` excludes the extension, and the extension is type checked with its
  own `tsconfig.json`.
