# Implementation Plan: Model Selection and Collapsible API Key

**Branch**: `claude/model-selection-pricing-e1c898` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-model-selection/spec.md`

## Summary

Add a model dropdown to the character generator, with two options: "Free models (default)", which is today's three free models, and "Claude Sonnet 5.6 (paid)". Hide the API key field behind an "Input your own OpenRouter API key?" button whenever the site has a shared key.

A new shared module, `app/utils/models.ts`, lists the options. The page sends only an option id, and the server turns it into OpenRouter slugs, so no model outside the list can be called. The choice lives in page state, so it resets on every visit. The route also gets clear messages for running out of credit and for an unavailable model. Decisions are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22 (`.nvmrc`)

**Primary Dependencies**: React Router 7 (SSR, route actions and loaders), React 19, Tailwind 4, lucide-react. No new dependencies.

**Storage**: N/A. The model choice is not saved (FR-012).

**Testing**: Vitest 4. Route tests call the `/api/character` action directly with `fetch` stubbed. The UI is checked by hand in the dev server; the repo has no component-test setup.

**Target Platform**: Web, served with `react-router-serve` and deployed on Vercel.

**Project Type**: Full-stack web app, one React Router project (`app/`).

**External service**: OpenRouter chat completions. The slug `anthropic/claude-sonnet-5.6` was checked live on 2026-12-26 at $2 / $10 per million tokens.

**Performance Goals**: None new. Sonnet requests take about as long as the free ones.

**Constraints**:
- The server must never call a model that isn't on the list (SC-005).
- A request with no `model` field must still work (R2).
- The key is never logged or sent back to the page.

**Scale/Scope**: 2 model options, 1 page, 1 API route. About 6 files touched.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template. It has no ratified principles, so there are no gates to check.

The plan keeps to the working rules the repo already follows:
- Typed code with no `any`, enforced by lint.
- Tests for route behaviour, as the 002 CI gate set up.
- The `ci` check must pass before merging.

**Re-check after design**: still passes, with no violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/003-model-selection/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R7
├── data-model.md        # Phase 1: ModelOption, state shapes
├── quickstart.md        # Phase 1: how to validate
├── contracts/
│   ├── api-character.md # /api/character request and error changes
│   └── generator-ui.md  # ModelSelect and ApiKeyInput behaviour
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── utils/
│   └── models.ts                  # NEW: MODEL_OPTIONS, DEFAULT_MODEL_ID, findModelOption
├── components/
│   ├── ModelSelect.tsx            # NEW: labelled native select
│   └── ApiKeyInput.tsx            # CHANGED: collapsed button, then field; "required" label
├── hooks/
│   └── useCharacterGenerator.ts   # CHANGED: modelId state, sent with every request
└── routes/
    ├── character-generator.tsx    # CHANGED: one row with ModelSelect and ApiKeyInput
    └── api.character.tsx          # CHANGED: read and check `model`, map 402 and 404/502/503

tests/
├── api.character.test.ts          # CHANGED: model and error-mapping cases
└── models.test.ts                 # NEW: list sanity checks
```

**Structure Decision**: Single React Router app, the existing layout. The model list goes in `app/utils/` beside the other shared helpers. It is not a `.server.ts` file, because the page needs the labels too.

## Complexity Tracking

No constitution violations, so there is nothing to justify.
