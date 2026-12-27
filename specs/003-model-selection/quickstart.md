# Quickstart: Validate Model Selection

## Prerequisites

- Node 22 and pnpm. Run `pnpm install`.
- An OpenRouter key with a little credit, for the Sonnet check. A Sonnet character costs about 14¢ (estimated, not measured).

## Automated checks

```bash
pnpm test
```

```bash
pnpm typecheck
```

```bash
pnpm lint
```

Expected: everything passes, including the new cases in `tests/api.character.test.ts` and the model-list unit test ([research.md](./research.md) R7).

## Manual checks (dev server, `pnpm dev`, http://localhost:5173)

### A. Shared key set (`OPENROUTER_API_KEY` in `.env`)

1. Open the generator. You should see the **Model** dropdown showing "Free models (default)", and the "Input your own OpenRouter API key?" button, with no key field (SC-003).
2. Generate a character without changing anything. In the server log, `model: free` and the request uses the three free slugs (SC-001).
3. Pick "Claude Sonnet 5.6 (paid)" and generate. The server log shows `model: sonnet-5.6`, and the OpenRouter activity page shows `anthropic/claude-sonnet-5.6` (SC-002).
4. From that sheet, click Level up and answer a clarification. Both requests log `model: sonnet-5.6` (FR-005).
5. Reload the page. The dropdown is back to "Free models (default)" (FR-012).
6. Click the key button. The key field, show/hide control and openrouter.ai link appear, and stay open (SC-004).

### B. No shared key (remove `OPENROUTER_API_KEY`, restart)

1. Open the generator. The key field shows right away, labelled "(required)", with no button (FR-009).

### C. Errors ([contracts/api-character.md](./contracts/api-character.md))

1. Send a request with a made-up model id, for example from the browser console, using `fetch('/api/character', …)` with `model=gpt-x`. You get 400 Unknown model, and nothing in the OpenRouter log.
2. Pick Sonnet with a player key that has no credit. You see the "out of credit" message for player keys.
