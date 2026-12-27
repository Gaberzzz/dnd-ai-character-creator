# Research: Model Selection and Collapsible API Key

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-26

## R1. Where the list of models lives

**Decision**: One shared module, `app/utils/models.ts`, holds the model options. Each option has a short id (`free` or `sonnet-5.6`), a label, a free or paid marker, and the OpenRouter model slugs it calls. The page and the server both import it. The page sends only the option id, and the server looks it up to get the slugs.

**Rationale**: FR-006 says only models on the list may reach OpenRouter. If the page sent raw slugs, the server would have to check them against a second copy of the list. Sending an id means a lookup miss is the check. One module also keeps the dropdown labels and the server's slugs from drifting apart. The module imports nothing server-only, so the page can use it too.

**Alternatives considered**:
- *Send the OpenRouter slug from the page.* Rejected: it needs a separate allow-list, and a tampered request would carry a real slug.
- *Keep the list only on the server and load it from the route loader.* Rejected: it works, but it adds loader plumbing for a list that never changes while the app runs.

## R2. A model id that isn't on the list

**Decision**:
- **Missing** `model` field: use the default (`free`).
- **Unknown** `model` value: answer **400** `Unknown model`, and never call OpenRouter.

**Rationale**: A missing field keeps old clients working. That covers a page loaded before a deploy, and today's tests, which send no model. An unknown value can only come from a bug or a tampered request. Rejecting it is clearer than quietly switching models, and it makes SC-005 easy to test.

**Alternatives considered**:
- *Fall back to the default for unknown values.* Rejected: it hides bugs, and the player wouldn't know which model ran.

## R3. The OpenRouter request for each option

**Decision**: Keep the `models` array the route sends today:
- `free` → `['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'openrouter/free']`, unchanged.
- `sonnet-5.6` → `['anthropic/claude-sonnet-5.6']`.

`max_tokens: 16384` and the tool definitions stay the same for both.

**Rationale**: The slug `anthropic/claude-sonnet-5.6` was checked against OpenRouter's live model list on 2026-12-26, priced at $2 / $10 per million tokens. A one-item `models` array behaves like `model`, so the request has the same shape for every option. The tool-calling format is already OpenAI-style, which OpenRouter translates for Anthropic models.

**Alternatives considered**:
- *Add the free models as fallbacks after Sonnet.* Rejected: a player who picks Sonnet would sometimes get a free model without knowing it. The spec's edge case asks for a clear "unavailable" message instead.
- *Tune Sonnet's reasoning effort or add prompt caching now.* Deferred: these save money, but the spec doesn't ask for them. They belong in a follow-up, after real usage numbers are in.

## R4. Out-of-credit and model-unavailable errors (FR-013)

**Decision**: The route maps OpenRouter's error status to a clear message:

| OpenRouter status | Route answers | Message depends on |
|---|---|---|
| 401 / 403 | 401, unchanged | — |
| 402 (insufficient credits) | 402 | Key source. A **player key** is told to add credit at openrouter.ai. The **shared key** is told the shared credit has run out, and to switch to Free models or enter their own key. |
| 404, 502 or 503 on a paid option | 503 | The model's label: "Claude Sonnet 5.6 is unavailable right now. Switch to Free models or try again later." |
| anything else | 500, unchanged | — |

**Rationale**: 402 is OpenRouter's documented status for running out of credit. Which statuses mean "model unavailable" is less certain, so the mapping covers the common ones (404 no endpoint, 502/503 provider down), and anything else keeps today's generic 500. The hook already shows the response's `details` text, so no new page-side error handling is needed.

**To check during implementation**: confirm the exact statuses by calling OpenRouter with an empty-credit key and a made-up slug. If they differ, adjust the table. No other design depends on it.

## R5. Where the selected model is kept (FR-012)

**Decision**: Keep it in React state inside `useCharacterGenerator`, starting at `DEFAULT_MODEL_ID`. Nothing is saved: no localStorage, no cookie.

**Rationale**: Q2 = B, so the choice resets on every visit. Plain state does that for free. Because the same hook sends the first request, level-ups and clarification answers, all of them read the same state value (FR-005). Every request sends the model, so the server stays stateless.

## R6. The page layout (FR-001, FR-007–FR-009)

**Decision**:
- A new `ModelSelect` component sits on one row, with the key control to its right, and wraps to a second line on narrow screens.
- `ApiKeyInput` gets its own `expanded` state:
  - **Shared key exists**: it starts collapsed, as a button labelled "Input your own OpenRouter API key?". Clicking it shows today's field, with the show/hide control and the openrouter.ai link. The field stays open for the rest of the visit.
  - **No shared key**: the field shows right away, labelled "OpenRouter API Key (required):", with no button.
- Option labels: "Free models (default)" and "Claude Sonnet 5.6 (paid)" (FR-004).

**Rationale**: The page already knows whether a shared key exists (`hasServerKey` from the loader). The collapsed state only matters inside the component, so it lives there. A native `<select>` is accessible by default and matches the page's simple form controls, styled with the same orange-on-gray Tailwind classes.

**Alternatives considered**:
- *A custom dropdown with cost hints.* Rejected: the spec leaves cost hints out of scope, and a native select is enough for two options.

## R7. Testing

**Decision**:
- **Route** (`tests/api.character.test.ts`, Vitest, with `fetch` stubbed as in the existing tests), new cases for:
  - default slugs when `model` is missing;
  - Sonnet's slug for `sonnet-5.6`;
  - 400 with no fetch for an unknown model;
  - 402 mapping for player and shared keys;
  - 503 mapping for an unavailable paid model.
- **Model module**: a small unit test that every option has a label, a cost marker and at least one slug, and that the default id is on the list.
- **UI**: checked by hand in the dev server ([quickstart.md](./quickstart.md)), because the repo has no component-test setup (no Testing Library or jsdom). Adding one for two controls isn't worth the new dependencies.

**Rationale**: The rules that matter for cost and safety are in the route, and the existing tests already exercise it there without a server. The UI is small and easy to check by sight.
