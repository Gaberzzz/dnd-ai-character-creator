# Implementation Plan: Faster Character Generation

**Branch**: `claude/dnd-character-gen-optimization-3e1a89` (spec dir `003-faster-character-generation`) | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-faster-character-generation/spec.md`

## Summary

The spec asks for faster character generation. A new character becomes one AI request, the AI writes far less, level-ups return only what changed, the discarded web-search lookups go, and reasoning effort is turned down.

**Technical approach**:
- **No tool loop:** `/api/character` makes **one** OpenRouter call per user action, with no tool loop at all. `reasoning: { effort: 'low' }` and `response_format: json_object` are added, and the prompt is a single, compact schema.
- **Smaller drafts:** the model returns a compact **CharacterDraft**, with proficiency lists instead of skill maps, no derived numbers and spell names only. Level-ups return a **LevelUpChangeSet** instead.
- **Server-side completion:** the server completes the reply with pure functions: `completeDraft` / `applyLevelUp`, then `deriveStats`, then `enrichSpells`. `enrichSpells` fetches spell details from the dnd5e-api by index, in parallel, with an in-memory cache.
- **Same browser contract:** the browser-facing contract is unchanged, and the browser just stops wrapping the prompt.

Research decisions are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22 (`engines: >=22 <23`)

**Primary Dependencies**:
- React Router 7 (framework mode, SSR), with React 19 and an `ActionFunction` route.
- OpenRouter chat-completions over `fetch`.
- The public dnd5e-api (SRD) over `fetch`.

**Storage**: none on the server. Characters live in the browser and in exported JSON (format unchanged). Spell lookups are cached in memory for each server instance.

**Testing**: Vitest 4 (`environment: node`, `tests/**/*.test.ts`), with `fetch` stubbed via `vi.spyOn(globalThis, 'fetch')`. Full gate: `pnpm check`.

**Target Platform**: Vercel serverless functions (preset), or `react-router-serve` on Node elsewhere.

**Project Type**: web application (one React Router app with a server action).

**Performance Goals**:
- 1 model call per new character (SC-001).
- ≥ 50% lower median generation time (SC-002).
- ≥ 40% fewer completion tokens for a level 5 caster (SC-003).

**Constraints**:
- Free OpenRouter models only (spec Assumptions).
- Must tolerate models that ignore `reasoning` or `response_format`.
- Spell lookup must not block generation: a 4 s timeout per spell, and failure counts as unknown.
- The saved `CharacterData` format is unchanged.

**Scale/Scope**: about 6 source files touched and 3 new modules, plus tests. No UI changes beyond the prompt no longer being wrapped.

All Technical Context items are resolved. There are no NEEDS CLARIFICATION items: the model and parameter choices are in research R1–R5.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template: no principles have been ratified. **There are no gates to evaluate, so it passes by default.** The plan follows the repo's working norms instead:
- **CI gate:** `pnpm check` must pass. That covers typecheck, lint, prettier, tests, both builds and the audit (spec 002).
- **No secrets in code:** keys still come only from the form or `OPENROUTER_API_KEY`.
- **Tests stay offline:** no test reaches a real external service.

**Post-design re-check**: the design adds no dependencies and no new services. The new modules are pure and unit-tested. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/003-faster-character-generation/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R8
├── data-model.md        # Phase 1: CharacterDraft, LevelUpChangeSet, SpellRef, derive rules
├── quickstart.md        # Phase 1: validation and benchmark guide
├── contracts/
│   ├── api-character.md # POST /api/character (browser ↔ server, outbound calls)
│   └── ai-replies.md    # JSON the model must return
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── routes/
│   └── api.character.tsx       # REWRITE: one model call; parse → complete/merge → enrich → derive; drop tools,
│                               #   executeTool, validateCharacterSpells, debug body logs; add timing/usage log line
├── utils/
│   ├── characterPrompt.ts      # REWRITE: buildNewCharacterSystemPrompt(), buildLevelUpSystemPrompt() (single source)
│   ├── characterDraft.ts       # NEW: completeDraft(draft) → CharacterData; applyLevelUp(existing, changeSet)
│   ├── characterDerive.ts      # NEW: deriveStats(character), with implied-bonus preservation
│   ├── spellLookup.server.ts   # NEW: spellIndex(name), lookupSpell (cached, timeout), toCharacterSpell, enrichSpells
│   ├── dnd5e-api.ts            # DELETE (all exports unused after R1; spell lookup moves to spellLookup.server.ts)
│   └── characterUtils.ts       # reuse calculateModifier, calculateProficiencyBonusFromLevel, skillToAbility (unchanged)
├── hooks/
│   └── useCharacterGenerator.ts # send raw prompt; drop buildCharacterGenerationPrompt and the client-side description defaults
└── types/character.ts           # unchanged (draft/change-set types live in characterDraft.ts)

tests/
├── api.character.test.ts        # EXTEND: one call, request body shape, level-up merge, clarification pass-through
├── characterDerive.test.ts      # NEW
├── characterDraft.test.ts       # NEW: completeDraft + applyLevelUp
├── spellLookup.test.ts          # NEW: index slugging, mapping, unknown/timeout, cache reuse
└── fixtures/
    ├── sampleCharacter.ts       # existing
    └── srdSpells.ts             # NEW: recorded dnd5e-api replies (fireball, fire-bolt, hunters-mark)
```

**Structure Decision**: this is the existing single React Router app. Server-only lookup code gets the `.server.ts` suffix, the same convention as `serverKey.server.ts` and `rollStore.server.ts`, so it never ships to the browser. The pure draft and derive modules have no suffix, so the browser could reuse them later (for example, to recompute after JSON import).

### Request flow after the change

```text
browser ──form(prompt, apiKey?, existingCharacter?, messages?)──► action
  action: key check (unchanged)
        → system = existingCharacter ? levelUpPrompt : newCharacterPrompt
        → ONE fetch to OpenRouter {models, messages, max_tokens 8192, reasoning low, response_format json_object}
        → parse reply (strict JSON, then loose fallback)
        → clarification? return as-is
        → levelUp? applyLevelUp(existing, set/add/remove) : completeDraft(draft)
        → deriveStats
        → enrichSpells (parallel, cached, 4s timeout; only new spells on level-up)
        → log {ms, prompt_tokens, completion_tokens, reasoning_tokens, model}
        → { choices:[{message:{content: JSON}}], modelCalls: 1 }
```

### Order of work (suggested; tasks.md will refine it)

1. **`characterDerive.ts` and its tests.** These are pure, depend on nothing new, and are safe to land first.
2. **`spellLookup.server.ts`, its tests and the fixture.**
3. **`characterDraft.ts` (`completeDraft`, `applyLevelUp`) and its tests.**
4. **`characterPrompt.ts` rewrite.**
5. **Route rewrite and the updated route tests.** This deletes `dnd5e-api.ts`.
6. **Hook change** (raw prompt).
7. **`pnpm check`, then quickstart steps 2–6 for the measurements.**

Steps 1–3 are independent of each other. Steps 4–6 depend on them.

## Risks

| Risk | Mitigation |
|---|---|
| A free model ignores the compact schema and returns the old full shape | `completeDraft` accepts the old shape too: it reads `skills`/`savingThrows` maps when the lists are missing, and `class`/`level` when `classes` is missing. Derived values are recalculated either way. |
| The model mis-names spells (wrong index) | The exact-name fallback against the cached list. Otherwise the spell is kept by name (FR-005). |
| dnd5e-api is slow or down | A 4 s timeout per spell, all in parallel, so the worst case adds about 4 s, not one wait per spell. A bundled SRD file is the follow-up if this proves common. |
| Losing expertise on old characters during a level-up | Implied-bonus preservation (research R3), plus a unit test. |
| `reasoning: low` lowers quality (wrong spell levels, bad math) | The math is now done in code. The spell levels the model gives are replaced by the SRD level when the spell is found. Quality is checked in quickstart step 4. |

## Complexity Tracking

No constitution violations to justify.
