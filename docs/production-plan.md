# Production plan: D&D AI Character Creator

How to take this app live the way Tubigan went live: on Cloudflare Workers with a free
`workers.dev` address, a staging copy and a production copy, a CI check that must pass before
anything merges, email alerts, and a runbook plus a go-live checklist. Tubigan's version of this
work is `specs/002-production-go-live/`, `docs/runbook.md` and `docs/go-live-checklist.md` in
that repo.

## What Tubigan does, and what carries over

| Tubigan                                                                   | Here                                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Spec Kit feature `002-production-go-live` (spec → plan → tasks)           | Same: one Spec Kit feature for go-live (Step 2)                                            |
| One Worker serves the API and the built app (`[assets]`, SPA fallback)    | One Worker runs the React Router server and serves `build/client` and `/obr/`              |
| `wrangler.toml`: local dev at top level, `[env.staging]`, `[env.production]` | Same layout                                                                             |
| `deploy:staging`, `deploy:prod`, `rollback:prod` scripts                  | Same scripts, without the database migrations step                                         |
| Secrets only through `wrangler secret put`                                | The OpenRouter key and the alert ping URL                                                  |
| Free `workers.dev` address, chosen once, never renamed                    | Same. The Owlbear extension's manifest URL depends on it                                   |
| `.github/workflows/ci.yml` + branch protection on `main`                  | Same, on `master`                                                                          |
| Workers Logs with invocation logs off; own one-line request logs          | Same. Never log prompts, characters or keys                                                |
| healthchecks.io: `errors` check pinged by a 15-minute cron                | Same. There's no backup check                                                              |
| Rate limiter on owner sign-in (`REGISTER_LIMITER`)                        | Rate limiter on `/api/character`, which spends OpenRouter credit                           |
| D1 database, R2 nightly backups, restore drill                            | **Not needed.** The app stores nothing on the server except recent dice rolls              |
| Device registration, PINs, offline counter                                | **Not needed**                                                                             |

## Step 0: Revoke the leaked OpenRouter key (do this today)

`app/hooks/useCharacterGenerator.ts:68` hard-codes an OpenRouter key as a fallback. It has been
in git since 2026-02-17 (commit `5ace373`). The GitHub repo is **public**, and the key is sent to
every visitor's browser. Anyone can use it, and removing it from the code won't help, because
it stays in the git history.

1. Revoke the key at openrouter.ai → Keys. You have to do this yourself. Check that account's
   usage for spending that wasn't yours.
2. Delete the fallback so the app only uses a key the user typed in, or the server's key from
   Step 4.
3. Never put a key in source again. Locally it goes in `.dev.vars`, which must be git-ignored.
   On staging and production it goes in through `wrangler secret put`.

## Step 1: Clean up the repo

- Stop tracking the 49 `tmpclaude-*-cwd` files and `owlbear-extension/node_modules`
  (2,810 files), then add both to `.gitignore`.
- Remove the debug code: the `fetch('http://127.0.0.1:7242/ingest/…')` calls in
  `app/routes/api.character.tsx` and `app/hooks/useCharacterGenerator.ts`, and the `fs` write
  to `.cursor/debug.log` in `api.character.tsx`. Workers have no file system, so that write
  would fail there.
- Use one package manager. Like Tubigan, that's pnpm 9 and Node 22 (`.nvmrc`). Delete both
  `package-lock.json` files and commit a `pnpm-lock.yaml`. Making `owlbear-extension` a pnpm
  workspace package is optional.
- Remove the old deploy paths: `gh-pages` with the `homepage`/`deploy` scripts, `vercel.json`,
  the `Dockerfile` and `.dockerignore`, and `public/404.html` if only GitHub Pages used it.
- Remove the unused `my-react-router-app/` folder and the root `field-attributes.json` if
  nothing reads them.
- Fix the hard-coded `"HTTP-Referer": "http://localhost:5173"` sent to OpenRouter. Use the
  request's origin.

## Step 2: Write the go-live spec with Spec Kit (same flow as Tubigan)

1. `/speckit-constitution`: the project rules. Suggested principles: no secrets in source; the
   OpenRouter key never reaches the browser; every change goes through a PR with CI passing;
   stay on the free plan; keep it simple.
2. `/speckit-specify production go-live`: who uses it (you and your players at the table, or
   the public), the address, alerts, and the key decision below.
3. `/speckit-clarify`, then `/speckit-plan`, `/speckit-tasks` and `/speckit-implement`. Steps
   3–8 below are the expected content of that plan.

## Step 3: Run it on Cloudflare Workers

React Router 7 runs on Workers through `@cloudflare/vite-plugin`.

- Add `@cloudflare/vite-plugin` and `wrangler`, plus a `workers/app.ts` entry that hands
  requests to React Router's request handler. Keep `ssr: true`.
- Add a `wrangler.toml` laid out like Tubigan's `apps/api/wrangler.toml`:
  - Top level is local dev: `compatibility_flags = ["nodejs_compat"]`, `vars.ENV = "dev"`, and
    `[observability]` on with `invocation_logs = false`.
  - `[env.staging] name = "dnd-staging"`.
  - `[env.production] name = "dnd"`. This gives `https://dnd.<subdomain>.workers.dev`. **Never
    rename it** once players have installed the Owlbear extension, because its manifest URL
    would change.
  - Each environment has a `triggers.crons = ["*/15 * * * *"]` for the error-rate ping (Step 6).
- **Shared dice rolls need a new home.** `app/utils/rollStore.server.ts` keeps rolls in a module
  variable. On Workers every isolate has its own copy, and that copy is wiped at random, so
  players would miss each other's rolls. Move the list into one Durable Object (`RollRoom`,
  last 100 rolls). Durable Objects are on the free plan. Also decide whether rolls need
  separate rooms per table instead of one list for everyone (see the decisions below).
- Scripts in `package.json`, named like Tubigan's:
  - `"deploy:staging": "pnpm build:obr && pnpm build && wrangler deploy --env staging"`
  - `"deploy:prod": "pnpm build:obr && pnpm build && wrangler deploy --env production"`
  - `"rollback:prod": "wrangler rollback --env production"`
- Check that `pdf-lib` and the fillable PDFs in `public/` still work when served as Worker
  static assets.

## Step 4: Protect the OpenRouter key and the bill

Choose one (decision below):

- **A. Bring your own key only.** Each user pastes their own OpenRouter key. The server only
  passes it through and never stores or logs it. This costs you nothing, but it's friction for
  players.
- **B. Server-held key.** `wrangler secret put OPENROUTER_API_KEY --env production`, read from
  `env` in the action and never sent to the browser. You need all three of these:
  - a Workers rate limit binding on `/api/character` (for example 10 requests per minute per
    IP, like Tubigan's `REGISTER_LIMITER`);
  - a credit limit on that OpenRouter key;
  - a cap on `maxToolCalls` and `max_tokens` per request (`openai/gpt-4o-mini`, 4096 today).

  Optionally, a shared table password if the app is just for your group.

## Step 5: CI merge gate

- `.github/workflows/ci.yml`, copied from Tubigan's (`pnpm/action-setup`, `setup-node` reading
  `.nvmrc`, `pnpm install --frozen-lockfile`). It runs `pnpm typecheck`, `pnpm lint`,
  `pnpm test`, `pnpm build`, `pnpm build:obr` and `pnpm audit --prod --audit-level high`. No
  secrets and no deploys.
- This repo has no lint or tests yet. Add ESLint and Prettier like Tubigan, plus a few Vitest
  tests for the parts most likely to break quietly: `characterMigration`, `diceRoller`,
  `pdfFieldMapping`, and the roll API's input checks.
- GitHub → Settings → Branches → `master`: require a PR and the `ci` check, with no bypassing.

## Step 6: Health check and alerts (healthchecks.io, free)

- Add a `/api/health` route that answers `{"ok":true}`.
- One-line request logs: method, path, status, duration. Never the prompt, the character or
  the key.
- The 15-minute cron counts 5xx responses and pings a healthchecks.io check `dnd-errors`
  (Simple, period 15 minutes, grace 15 minutes) with success or fail. The URL goes in
  `wrangler secret put HC_ERRORS_URL --env production`. Send the alert emails to you, the
  developer.
- Test with *Ping now → Fail* when you set it up, then once a month, like Tubigan.

## Step 7: Owlbear Rodeo extension

- `pnpm build:obr` writes to `public/obr/`, so the Worker serves it at
  `https://dnd.<subdomain>.workers.dev/obr/manifest.json`. That's the URL players add in
  Owlbear Rodeo.
- Set `DEFAULT_SERVER` in `owlbear-extension/src/App.tsx` from an env var at build time, so
  the production build points at the production address and staging at staging.
- Check that Owlbear's popover loads over HTTPS and that its cross-origin requests to
  `/api/rolls` pass CORS. Allow only the Owlbear origin, not `*`.

## Step 8: Docs, copied from Tubigan's shape

- `docs/runbook.md` covers:
  - an environments table (staging and production addresses);
  - **Never change** (Worker name `dnd`, the `workers.dev` subdomain, no committed secrets);
  - first-time setup (`wrangler login`, secrets, first deploy, health check, HTTP→HTTPS);
  - alerts and what each email means;
  - release (staging first, then prod);
  - rollback;
  - rotating the OpenRouter key.
- `docs/go-live-checklist.md`, a table with *Done by* and *Date* columns:
  1. leaked key revoked;
  2. production deployed and `/api/health` answers over HTTPS;
  3. OpenRouter credit limit set;
  4. rate limit tested (the 11th request in a minute gets 429);
  5. alert test emails received;
  6. Owlbear extension installed from the production URL, and a roll shows for a second player;
  7. PDF export works on production;
  8. merge gate turned on;
  9. Cloudflare billing shows the free plan;
  10. go-live date.
- Update the README: local run with pnpm, the checks command, and links to both docs.

## Release flow once live (same as Tubigan)

1. Merge through a PR with `ci` green.
2. On an up-to-date `master`, run `pnpm deploy:staging`. Open the staging address, generate one
   character, export a PDF, and make a roll.
3. Run `pnpm deploy:prod`, then check `/api/health`.
4. If the release is bad, run `pnpm rollback:prod`.

## Decisions needed before Step 3

1. **Who pays for AI calls?** Option A (each user's own key) or B (server key, rate-limited and
   with a credit limit).
2. **Who is it for?** Just your table (consider a shared password) or anyone with the link.
3. **Shared rolls:** one list for everyone, as today, or a room per table or campaign.
4. **Worker name:** `dnd` gives `dnd.<subdomain>.workers.dev`. It's permanent once the Owlbear
   extension is in use.
