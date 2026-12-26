# Production plan: D&D AI Character Creator

How to take this app live the way Tubigan went live: on Cloudflare Workers with a free
`workers.dev` address, a staging copy and a production copy, a CI check that must pass before
anything merges, email alerts, and a runbook plus a go-live checklist. Tubigan's version of this
work is `specs/002-production-go-live/`, `docs/runbook.md` and `docs/go-live-checklist.md` in
that repo.

## How to use this plan

Each step below is one Spec Kit feature and stands on its own. Do them in order, one feature
branch each:

```text
/speckit-specify step 1 from docs/production-plan.md
```

Then `/speckit-clarify` (it answers the step's **Open questions**), `/speckit-plan`,
`/speckit-tasks`, `/speckit-implement`, and a PR. Mark the step's **Status** when it merges.

Before the first step, run `/speckit-constitution` once. Suggested principles are the
**Rules for every step** below.

| Step | Feature                                  | Depends on | Status      |
| ---- | ---------------------------------------- | ---------- | ----------- |
| 0    | Revoke the leaked OpenRouter key         | none       | In progress |
| 1    | Repo cleanup                             | none       | In review   |
| 2    | CI merge gate                            | 1          | Not started |
| 3    | Host on Cloudflare Workers               | 1          | Not started |
| 4    | Protect the OpenRouter key and the bill  | 3          | Not started |
| 5    | Health check and alerts                  | 3          | Not started |
| 6    | Owlbear extension in production          | 3          | Not started |
| 7    | Runbook, go-live checklist and go-live   | 2–6        | Not started |

## Rules for every step

- **No secrets in source.** Keys and URLs with tokens go in `.dev.vars` locally (git-ignored)
  and in `wrangler secret put` on staging and production.
- **The OpenRouter key never reaches the browser** unless it's the user's own key that they
  typed in.
- **Stay on the free plan:** Cloudflare Workers free tier, healthchecks.io free.
- **Every change goes through a PR,** with CI passing once Step 2 is in.
- **Logs never hold prompts, characters or keys.** Only method, path, status and duration.
- **The production address is permanent** once players install the Owlbear extension: the
  Worker name and the account's `workers.dev` subdomain never change.
- **Keep it simple.** Unlike Tubigan, there's no database, no backups, no device sign-in and no
  offline mode. The app stores nothing on the server except recent dice rolls.

## What Tubigan does, and where it lands here

| Tubigan                                                                       | Here                                                       | Step |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------- | ---- |
| `.github/workflows/ci.yml` + branch protection                                | Same, on `master`                                          | 2    |
| One Worker serves the API and the built app                                   | One Worker runs React Router and serves the static files   | 3    |
| `wrangler.toml`: local dev at top level, `[env.staging]`, `[env.production]`  | Same layout                                                | 3    |
| `deploy:staging`, `deploy:prod`, `rollback:prod`                              | Same scripts, without migrations                           | 3    |
| Rate limiter on owner sign-in                                                 | Rate limiter on `/api/character`                           | 4    |
| healthchecks.io `errors` check from a 15-minute cron                          | Same; no backup check                                      | 5    |
| `docs/runbook.md`, `docs/go-live-checklist.md`                                | Same shape                                                 | 7    |
| D1, R2 nightly backups, restore drill, device registration, PINs, offline     | Not needed                                                 | none |

---

## Step 0: Revoke the leaked OpenRouter key

**Not a Spec Kit feature.** It's a manual task for the account owner.

**Background.** `app/hooks/useCharacterGenerator.ts` hard-coded an OpenRouter key as a
fallback from 2026-02-17 (commit `5ace373`) until commit `b3fa474`. The GitHub repo is public,
and the key was sent to every visitor's browser. Removing it from the code doesn't stop it
working, because it stays in the git history.

**Done when:**

- [x] The key is removed from the code, and the API answers 400 without a key (`b3fa474`).
- [ ] The key is revoked at openrouter.ai → Keys.
- [ ] That account's usage is checked for spending that wasn't yours.

---

## Step 1: Repo cleanup

**Spec it:** `/speckit-specify step 1 from docs/production-plan.md`
**Depends on:** nothing.

**Goal.** A clean checkout installs with one command, starts, builds and typechecks with no
errors, and holds only source files. Every later step needs this.

**Why.** Today a fresh install doesn't start or build, the typecheck fails (2 errors on a fresh
install, 24 in a checkout that also holds `.claude/worktrees/` copies), and git tracks thousands
of files that don't belong there. CI (Step 2) can't pass until this is fixed.

**In scope:**

- Fix the missing dependency: `app/root.tsx` imports `react-router-dom`, which isn't in
  `package.json`. Switch the import to `react-router`, which React Router 7 uses.
- Fix the existing TypeScript errors so `typecheck` passes.
- Stop tracking the 49 `tmpclaude-*-cwd` files and `owlbear-extension/node_modules`
  (2,810 files), and add both to `.gitignore`.
- Remove the debug code: the `fetch('http://127.0.0.1:7242/ingest/…')` calls in
  `app/routes/api.character.tsx` and `app/hooks/useCharacterGenerator.ts`, and the `fs` write
  to `.cursor/debug.log` in `api.character.tsx`.
- Use one package manager. Like Tubigan, that's pnpm 9 and Node 22 (`.nvmrc`). Delete both
  `package-lock.json` files and commit a `pnpm-lock.yaml`.
- Remove the old deploy paths: `gh-pages` with the `homepage`/`deploy` scripts, `vercel.json`,
  the `Dockerfile` and `.dockerignore`, and `public/404.html` if only GitHub Pages used it.
- Remove `my-react-router-app/` and the root `field-attributes.json` if nothing reads them.
- Make `.claude/launch.json` work on Linux and Windows, or document the difference.
- Update the README's "Getting Started" section for pnpm.

**Out of scope:** new features, hosting changes, and adding lint or tests (Step 2).

**Done when:**

- On a fresh clone, `pnpm install && pnpm dev` opens the generator at `http://localhost:5173`
  with no console errors.
- `pnpm typecheck` and `pnpm build` both pass.
- `git ls-files | grep -E 'tmpclaude|node_modules'` prints nothing.
- No code calls `127.0.0.1:7242` or writes files.

**Open questions:**

- Are `my-react-router-app/`, `field-attributes.json` and `/form-field-extractor` still used?
- Should `owlbear-extension` become a pnpm workspace package?

---

## Step 2: CI merge gate

**Spec it:** `/speckit-specify step 2 from docs/production-plan.md`
**Depends on:** Step 1.

**Goal.** Every PR into `master` runs the same checks automatically, and GitHub refuses to
merge until they pass, as in Tubigan.

**Why.** Nothing checks changes before they reach production today.

**In scope:**

- Add ESLint (typescript-eslint) and Prettier, with the same config as Tubigan: `pnpm lint`
  and `pnpm format`.
- Add Vitest with a first set of tests for the parts that break quietly:
  - `app/utils/characterMigration.ts` (old saved characters still load);
  - `app/utils/diceRoller.ts`;
  - `app/utils/pdfFieldMapping.ts`;
  - the `/api/rolls` input checks;
  - `/api/character` answering 400 without a key.
- Add `.github/workflows/ci.yml`, copied from Tubigan's: `pnpm/action-setup`, `setup-node`
  reading `.nvmrc`, and `pnpm install --frozen-lockfile`. It then runs `pnpm typecheck`,
  `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm build:obr` and
  `pnpm audit --prod --audit-level high`. It has `contents: read`, no secrets and no deploys.
- Add the README's "Checks" section with the one-line command.
- Branch protection, set by hand: GitHub → Settings → Branches → `master` → require a PR and the
  `ci` check, with no bypassing.

**Out of scope:** automatic deploys from CI. Tubigan deploys by hand, and so does this app.

**Done when:**

- A PR with a type error, a lint error or a failing test shows `ci` red and can't be merged.
- A clean PR shows `ci` green.
- `pnpm audit --prod --audit-level high` passes, or each advisory is fixed.

**Open questions:** none.

---

## Step 3: Host on Cloudflare Workers (staging and production)

**Spec it:** `/speckit-specify step 3 from docs/production-plan.md`
**Depends on:** Step 1.

**Goal.** The app runs at a staging address and a production address on Cloudflare Workers,
and you release with `pnpm deploy:staging`, `pnpm deploy:prod` and `pnpm rollback:prod`, as in
Tubigan.

**Why.** The app has no live home. The old GitHub Pages, Vercel and Docker setups are being
removed in Step 1.

**In scope:**

- Add `@cloudflare/vite-plugin` and `wrangler`, plus a `workers/app.ts` entry that hands
  requests to React Router's request handler. Keep server rendering (`ssr: true`).
- Add a `wrangler.toml` laid out like Tubigan's `apps/api/wrangler.toml`:
  - Top level is local dev: `compatibility_flags = ["nodejs_compat"]`, `vars.ENV = "dev"`, and
    `[observability]` on with `invocation_logs = false`.
  - `[env.staging]` with the name `dnd-staging`.
  - `[env.production]` with the name `dnd`, which gives `https://dnd.<subdomain>.workers.dev`.
    Add a comment that it must never be renamed.
- **Move shared dice rolls into one Durable Object** (`RollRoom`, last 100 rolls). Today
  `app/utils/rollStore.server.ts` keeps them in a module variable. On Workers every isolate has
  its own copy, and that copy is wiped at random, so players would miss each other's rolls.
  `/api/rolls` keeps the same request and response shape.
- Fix `"HTTP-Referer": "http://localhost:5173"` sent to OpenRouter. Use the request's origin.
- Add these scripts:
  - `"deploy:staging": "pnpm build:obr && pnpm build && wrangler deploy --env staging"`
  - `"deploy:prod": "pnpm build:obr && pnpm build && wrangler deploy --env production"`
  - `"rollback:prod": "wrangler rollback --env production"`
- Static files are served by the Worker, including the fillable PDFs in `public/` and `/obr/`.
- `http://` redirects to `https://`.

**Out of scope:** server-held keys and rate limits (Step 4), alerts (Step 5), Owlbear URL
changes (Step 6) and a custom domain.

**Done when:**

- After `pnpm deploy:staging`, a character can be generated, edited and exported to PDF on the
  staging address.
- Two browsers on staging see each other's dice rolls within the poll interval, including
  after a redeploy.
- `pnpm deploy:prod` gives the same result on the production address.
- `pnpm rollback:prod` puts the previous version back.
- `pnpm dev` still works locally.

**Open questions:**

- **Rooms:** one shared roll list for everyone, as today, or a room per table or campaign
  (for example `/api/rolls?room=<code>`)?
- **Worker name:** `dnd` gives `dnd.<subdomain>.workers.dev`. It's permanent once the Owlbear
  extension is in use. Is that the name you want?

---

## Step 4: Protect the OpenRouter key and the bill

**Spec it:** `/speckit-specify step 4 from docs/production-plan.md`
**Depends on:** Step 3.

**Goal.** A public address can't run up an OpenRouter bill or leak a key.

**Why.** `/api/character` calls OpenRouter in a loop with tools, and every call costs money.
The leak in Step 0 shows what happens when a key is reachable.

**In scope.** Pick one option:

- **A. Bring your own key only.** Each user pastes their own OpenRouter key. The server only
  passes it through and never stores or logs it. Optionally, remember it in the user's own
  browser (`localStorage`), with a "forget key" button.
- **B. Server-held key.** `wrangler secret put OPENROUTER_API_KEY --env production` (and for
  staging), read from `env` in the action and never sent to the browser. It also needs:
  - a Workers rate limit binding on `/api/character`, like Tubigan's `REGISTER_LIMITER` (for
    example 10 requests per minute per IP), answering 429 with a friendly message;
  - a credit limit on that OpenRouter key, set in the OpenRouter dashboard;
  - limits per request on `maxToolCalls` and `max_tokens` (`openai/gpt-4o-mini`, 4096 today);
  - optionally, a shared table password.

Both options also:

- Check the request size and the prompt length before calling OpenRouter.
- Never log the prompt, the key or the answer.

**Out of scope:** user accounts and payments.

**Done when:**

- With option B, the 11th request in a minute gets 429, and the key doesn't appear anywhere in
  the browser (page source, network panel, built JS).
- With option A, a request without a key gets 400, and the key doesn't appear in Workers Logs.
- An oversized prompt is refused before OpenRouter is called.

**Open questions:**

- **Who pays:** option A or B?
- **Audience:** just your table (a shared password) or anyone with the link?
- If B, what monthly credit limit?

---

## Step 5: Health check and alerts

**Spec it:** `/speckit-specify step 5 from docs/production-plan.md`
**Depends on:** Step 3.

**Goal.** You get an email when production starts failing, as in Tubigan's `tubigan-errors`
check.

**Why.** Today nobody finds out when the app or OpenRouter breaks until a player complains.

**In scope:**

- A `/api/health` route that answers `{"ok":true}`.
- One-line request logs: method, path, status and duration only.
- A cron trigger every 15 minutes (`triggers.crons = ["*/15 * * * *"]` per environment) that
  counts 5xx responses in the window. It pings a healthchecks.io check `dnd-errors` with
  success, or with fail and "N/M errors (x%)" above 5 %.
- The ping URL is a secret: `wrangler secret put HC_ERRORS_URL --env production`.
- healthchecks.io setup, by hand: free plan, an email integration to the developer, and the
  check `dnd-errors` set to Simple, period 15 minutes, grace 15 minutes.

**Out of scope:** backup checks (there's no database) and paid monitoring.

**Done when:**

- `/api/health` answers on staging and production.
- *Ping now → Fail* on the check sends an email within a few minutes.
- Stopping the Worker's cron (or the Worker itself) triggers a "no ping" email.
- Logs hold no prompts, characters or keys.

**Open questions:**

- Who besides the developer gets the alert emails?
- Should OpenRouter errors (401, 429, 5xx) count towards the error rate?

---

## Step 6: Owlbear extension in production

**Spec it:** `/speckit-specify step 6 from docs/production-plan.md`
**Depends on:** Step 3 (and the rooms decision there).

**Goal.** Players add the extension in Owlbear Rodeo from the production URL, and rolls from the
character sheet show up for everyone at the table.

**Why.** Today `DEFAULT_SERVER` in `owlbear-extension/src/App.tsx` is empty, so each player has
to type a server address by hand.

**In scope:**

- `pnpm build:obr` writes to `public/obr/`, so the Worker serves
  `https://dnd.<subdomain>.workers.dev/obr/manifest.json`.
- Set `DEFAULT_SERVER` at build time from an env var: the production address for production,
  the staging address for staging.
- CORS on `/api/rolls`: allow the Owlbear Rodeo origin only, not `*`. Remove the
  `Access-Control-Allow-Origin: *` from `vite.config.ts` unless it's still needed locally.
- If Step 3 added rooms, the extension lets the player enter or pick the room.
- Update the manifest's `author` and `description`, and bump the version.

**Out of scope:** publishing to the Owlbear Rodeo extension store.

**Done when:**

- In Owlbear Rodeo, adding the production manifest URL installs the extension with no
  settings to type.
- A roll on the character sheet appears as a notification for a second player in the same
  room.
- A request to `/api/rolls` from another origin is refused by CORS.

**Open questions:** whether to list the extension in the Owlbear Rodeo store later.

---

## Step 7: Runbook, go-live checklist and go-live

**Spec it:** `/speckit-specify step 7 from docs/production-plan.md`
**Depends on:** Steps 2–6.

**Goal.** Anyone with the Cloudflare login can release, roll back and fix the live app from one
page, and there's a dated record that the go-live checks passed, as in Tubigan.

**In scope:**

- `docs/runbook.md` covers:
  - an environments table (staging and production addresses);
  - **Never change**: the Worker name `dnd`, the `workers.dev` subdomain, no committed secrets;
  - first-time setup: `wrangler login`, secrets, the first deploy, the health check,
    HTTP→HTTPS;
  - alerts and what each email means;
  - release: staging first, then prod;
  - rollback;
  - rotating the OpenRouter key;
  - the merge gate setting.
- `docs/go-live-checklist.md`, a table with *Done by* and *Date* columns:
  1. leaked key revoked (Step 0);
  2. production deployed, and `/api/health` answers over HTTPS;
  3. `http://` ends up on `https://`;
  4. key protection tested (Step 4 "Done when");
  5. alert test email received;
  6. Owlbear extension installed from the production URL, and a roll shows for a second
     player;
  7. PDF export works on production;
  8. merge gate turned on;
  9. Cloudflare billing shows the free plan;
  10. go-live date.
- Update the README: what the app is, local run, checks, and links to both docs and the
  production address.

**Done when:** every checklist row has a name and a date, and the README links the production
address.

**Release flow once live (goes in the runbook):**

1. Merge through a PR with `ci` green.
2. On an up-to-date `master`, run `pnpm deploy:staging`. Open the staging address, generate one
   character, export a PDF, and make a roll.
3. Run `pnpm deploy:prod`, then check `/api/health`.
4. If the release is bad, run `pnpm rollback:prod`.
