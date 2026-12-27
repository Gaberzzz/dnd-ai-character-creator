---

description: "Task list for Model Selection and Collapsible API Key"
---

# Tasks: Model Selection and Collapsible API Key

**Input**: Design documents from `specs/003-model-selection/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/)

**Tests**: Included. The plan asks for route and model-list tests (research R7). UI checks are manual, done in the dev server using [quickstart.md](./quickstart.md).

**Organization**: Tasks are grouped by user story. US1 (model choice) and US2 (hidden key field) are independent, apart from both editing the same row in `character-generator.tsx`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no unfinished dependencies).
- **[Story]**: the user story the task belongs to.

## Path Conventions

This is a single React Router app: code is in `app/` and tests are in `tests/`, both at the repo root.

---

## Phase 1: Setup

**Purpose**: Nothing to set up. No new dependencies, config or folders are needed (plan: "No new dependencies").

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The model list that both the page and the route read (research R1). US1 needs it. US2 doesn't, but it is tiny and blocks nothing else.

- [X] T001 Create `app/utils/models.ts`. Export:
  - `type ModelId = 'free' | 'sonnet-5.6'`
  - `interface ModelOption { id: ModelId; label: string; cost: 'free' | 'paid'; openRouterModels: [string, ...string[]] }`
  - `MODEL_OPTIONS`, exactly two entries, in this order:
    - `{ id: 'free', label: 'Free models (default)', cost: 'free', openRouterModels: ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'openrouter/free'] }`
    - `{ id: 'sonnet-5.6', label: 'Claude Sonnet 5.6 (paid)', cost: 'paid', openRouterModels: ['anthropic/claude-sonnet-5.6'] }`
  - `DEFAULT_MODEL_ID: ModelId = 'free'`
  - `findModelOption(id: string): ModelOption | undefined`

  Import nothing server-only, because the page uses this file too. Add a short comment that the server only ever calls slugs from this list (FR-006).
- [X] T002 [P] Create `tests/models.test.ts` (Vitest). Assert that:
  - the ids are unique;
  - every option has a non-empty `label`, a `cost` of `free` or `paid`, and at least one `openRouterModels` entry;
  - `findModelOption(DEFAULT_MODEL_ID)` is defined, and its `cost` is `'free'`;
  - `findModelOption('gpt-x')` is `undefined`.

**Checkpoint**: `pnpm test tests/models.test.ts` passes.

---

## Phase 3: User Story 1 - Choose which AI model generates the character (Priority: P1) 🎯 MVP

**Goal**: The player picks "Free models (default)" or "Claude Sonnet 5.6 (paid)", and every generator request (new character, level-up, clarification answer) uses that model. The server rejects anything not on the list.

**Independent Test**: Use quickstart A2–A5 and C1. The default behaves as today, Sonnet is used when chosen, the choice resets on reload, and an unknown id gets a 400.

### Tests for User Story 1

> Write these first, in `tests/api.character.test.ts`. Use the file's existing `postForm`, `vi.stubEnv('OPENROUTER_API_KEY', 'sk-server')` and `fetch` spy patterns. Read the OpenRouter request body as `JSON.parse((fetchSpy.mock.calls[0][1] as RequestInit).body as string)`. These tests should fail until T005–T006 are done.

- [X] T003 [US1] In `tests/api.character.test.ts`, add `describe('POST /api/character model choice')` with these cases:
  - (a) No `model` field: `body.models` equals the `free` option's `openRouterModels`.
  - (b) `model=sonnet-5.6`: `body.models` equals `['anthropic/claude-sonnet-5.6']`.
  - (c) `model=gpt-x`: status 400, the JSON equals `{ error: 'Unknown model', details: 'Choose a model from the list and try again.' }`, and `fetchSpy` is not called.
  - (d) A blank `model` (`'  '`): treated as `free`.

  Import the expected slugs from `~/utils/models`, so the tests don't repeat them.
- [X] T004 [US1] In `tests/api.character.test.ts`, add `describe('POST /api/character OpenRouter errors')`, mocking `fetch` to resolve with each status in turn:
  - (a) 402 with a player `apiKey`: status 402, `error: 'Out of credit'`, and `details` is exactly "Your OpenRouter account is out of credit. Add credit at openrouter.ai/settings/credits, or switch to Free models."
  - (b) 402 with only the server key: status 402, and `details` is exactly "The shared credit has run out. Switch to Free models, or enter your own OpenRouter API key."
  - (c) 503 with `model=sonnet-5.6`: status 503, `error: 'Model unavailable'`, and `details` is exactly "Claude Sonnet 5.6 is unavailable right now. Switch to Free models or try again later."
  - (d) 404 and 502 with `model=sonnet-5.6` give the same 503 response.
  - (e) 503 with the default `free` model still gives today's generic 500.

  Keep the existing 401 behaviour covered.

### Implementation for User Story 1

- [X] T005 [US1] In `app/routes/api.character.tsx`, read and check `model`:
  - Read `formData.get('model')`.
  - Trim it. Missing or blank means `DEFAULT_MODEL_ID`.
  - Look it up with `findModelOption`.
  - **After** the existing missing-key check, and before any OpenRouter call, answer `Response.json({ error: 'Unknown model', details: 'Choose a model from the list and try again.' }, { status: 400 })` when the lookup fails.
  - Replace the hard-coded `models: [...]` array in the agent loop's `requestBody`, and its comment, with `models: modelOption.openRouterModels`.
  - Add `model: modelOption.id` to the "📝 Received Form Data" log object, and never log the key.
- [X] T006 [US1] In `app/routes/api.character.tsx`, in the agent loop's `!response.ok` branch, after the existing 401/403 return:
  - Map **402** to `Response.json({ error: 'Out of credit', details }, { status: 402 })`. `details` depends on whether a player key was used (`typeof userKey === 'string' && userKey.trim()`): use the exact player and shared texts from [contracts/api-character.md](./contracts/api-character.md).
  - When `modelOption.cost === 'paid'` and the status is 404, 502 or 503, return `Response.json({ error: 'Model unavailable', details: \`${modelOption.label.replace(' (paid)', '')} is unavailable right now. Switch to Free models or try again later.\` }, { status: 503 })`.
  - Keep every other status throwing as today.

  After this, T003 and T004 should pass.
- [X] T007 [P] [US1] Create `app/components/ModelSelect.tsx`:
  - Props: `{ value: ModelId; onChange: (id: ModelId) => void; disabled?: boolean }`.
  - Render a `<label>` "Model:" bound to a native `<select>` with one `<option value={o.id}>{o.label}</option>` per `MODEL_OPTIONS` entry.
  - Style it to match `ApiKeyInput`: `p-3 border border-orange-500 rounded-md bg-gray-800 text-orange-300 focus:ring-2 focus:ring-orange-400`, with the label in `text-sm font-medium text-orange-300`.
  - In `onChange`, narrow the value with `findModelOption` before calling `onChange`. Don't cast it.
- [X] T008 [US1] In `app/hooks/useCharacterGenerator.ts`:
  - Add `const [modelId, setModelId] = useState<ModelId>(DEFAULT_MODEL_ID)`. Don't save it anywhere, per FR-012: no localStorage.
  - In `generateCharacterData`, add `formData.append('model', modelId)` next to the `apiKey` append, so new characters, level-ups and clarification answers all send it.
  - Return `modelId` and `setModelId` from the hook.
- [X] T009 [US1] In `app/routes/character-generator.tsx`:
  - Take `modelId` and `setModelId` from `useCharacterGenerator`.
  - Wrap the existing `<ApiKeyInput … />` in `<div className="mb-6 flex flex-wrap items-start gap-4">`, with `<ModelSelect value={modelId} onChange={setModelId} disabled={loading} />` first and the key control after it, per [contracts/generator-ui.md](./contracts/generator-ui.md).
  - Move `ApiKeyInput`'s `mb-6` onto the wrapper (see T010).

**Checkpoint**: `pnpm test` passes. Quickstart A2–A5 and C1 pass in the dev server. US1 is shippable alone, with the key field still showing as today.

---

## Phase 4: User Story 2 - API key field hidden until asked for (Priority: P2)

**Goal**: When the site has a shared key, the key field starts hidden behind an "Input your own OpenRouter API key?" button. Without a shared key, the field shows right away and is marked required.

**Independent Test**: Use quickstart A1, A6 and B1. With a shared key there's only the button; one click shows the field, and it stays open. Without a shared key the field shows with "(required)". The existing key-priority tests still pass (FR-010).

### Implementation for User Story 2

- [X] T010 [US2] In `app/components/ApiKeyInput.tsx`:
  - Add `const [expanded, setExpanded] = useState(!optional)`.
  - When `!expanded`, render only `<button type="button" onClick={() => setExpanded(true)}>` with the exact text "Input your own OpenRouter API key?". Style it as a text-style orange button that lines up with the select (for example `p-3 text-orange-400 hover:text-orange-300 hover:underline`).
  - When `expanded`, render today's label, field, show/hide toggle and help text unchanged, except that the label reads "OpenRouter API Key (required):" when `optional` is false. Keep "(optional)" when it's true.
  - Provide no way to collapse it again.
  - Remove the outer `mb-6`, because the wrapper from T009 has it. Give the outer div `flex-1 min-w-64`, so the field takes the rest of the row and wraps below the select on narrow screens.

**Checkpoint**: Quickstart A1, A6 and B1 pass. US1 still works.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T011 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` from the repo root, and fix anything they report. Check there's no `any` or unchecked cast in the new code.
- [X] T012 Start the `dnd-app` preview (`.claude/launch.json`) and run quickstart sections A–C. Check the row wraps cleanly at mobile width (375px), and take a screenshot of the collapsed and the expanded states.
- [ ] T013 (Partly done 2026-12-26: a rejected key returns 401, as mapped. The 402 and fake-slug statuses are still unconfirmed, because they need a real key with no credit.) During implementation, check research R4's open question: which statuses OpenRouter returns for an empty-credit key and a made-up slug. If they differ from 402 and 404/502/503, update the mapping in `app/routes/api.character.tsx`, the tests in `tests/api.character.test.ts`, and [contracts/api-character.md](./contracts/api-character.md). Only use a key with no credit or a fake slug, so nothing is billed.
- [X] T014 [P] Update `README.md`: say that players can pick Free models or Claude Sonnet 5.6, that Sonnet runs on the shared key, and that the site owner should set a credit limit on that key in OpenRouter.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Foundational (T001–T002)**: T001 blocks US1. T002 can be written alongside T001.
- **US1 (T003–T009)**: depends on T001.
- **US2 (T010)**: depends on nothing but T009's wrapper. If US2 is done first, keep `mb-6` until T009 moves it.
- **Polish (T011–T014)**: after the stories you plan to ship.

### Within User Story 1

- T003 and T004 (tests) come before T005 and T006 (route).
- T005 comes before T006 (same file; T006 uses `modelOption`).
- T007 (component) is independent of the route work.
- T008 (hook) comes before T009 (page uses the hook's return).

### Parallel Opportunities

- T002 can run alongside T001's review.
- T007 (`ModelSelect.tsx`) can run alongside T003–T006 (test and route files).
- T014 (README) can run alongside T011–T013.
- T003 and T004 edit the same test file, so do them in sequence.

### Parallel Example: User Story 1

```text
Together: T007 "Create ModelSelect.tsx"  +  T003 "Route tests for model choice"
Then:     T004 → T005 → T006 (route + tests, one file pair, in sequence)
Then:     T008 → T009 (hook, then page)
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. T001–T002: the model list.
2. T003–T009: tests, route, component, hook and page.
3. Stop and check quickstart A2–A5 and C1. This is shippable: players can pick Sonnet 5.6, and the key field looks as it does today.

### Incremental Delivery

1. Ship US1, the model dropdown.
2. Add US2 (T010), the hidden key field. It's one component change.
3. Do the polish tasks (T011–T014) before the pull request.

---

## Notes

- Exact strings ("Input your own OpenRouter API key?", the error `details` texts, the option labels) come from the contracts. Copy them exactly, because the tests compare them exactly.
- A 402 from OpenRouter usually means the shared credit has run out. Set a credit limit on the shared key in OpenRouter (spec Assumptions).
- Commit after each phase checkpoint.
