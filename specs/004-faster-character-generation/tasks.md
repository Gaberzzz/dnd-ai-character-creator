---

description: "Task list for Faster Character Generation"
---

# Tasks: Faster Character Generation

**Input**: Design documents from `/specs/004-faster-character-generation/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included. The plan (research R8) and quickstart step 1 require unit and route tests, and `pnpm check` is the CI gate. Tests run under Vitest in the node environment, with `fetch` stubbed by `vi.spyOn(globalThis, 'fetch')`. No test may reach openrouter.ai or dnd5eapi.co.

**Organization**: Tasks are grouped by user story (spec.md), so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US4 from spec.md
- Paths are from the repository root: a single React Router app in `app/`, with tests in `tests/`

---

## Phase 1: Setup

**Purpose**: Record the "before" numbers and the shared test data.

- [ ] T001 Capture the baseline from `master`, following specs/004-faster-character-generation/quickstart.md step 2. Run prompts P1–P4, 5 times each. Record the wall-clock time, the number of `📤 Sending Request to OpenRouter` log lines and (if logged) the completion tokens per run. Write the medians into a new table `## Baseline (master)` at the end of specs/004-faster-character-generation/quickstart.md. *This needs a real key and network access, and must be done before T014 lands.*
- [X] T002 [P] Create tests/fixtures/srdSpells.ts. Export the dnd5e-api `GET /api/spells/{index}` JSON bodies for `fire-bolt` (a cantrip with `damage.damage_at_character_level`), `fireball` (with `damage.damage_at_slot_level`, `dc.dc_type`, `material` and `higher_level`) and `hunters-mark` (concentration, no damage). Also export a small `GET /api/spells` list body (`{ count, results: [{ index, name, level, url }] }`) that holds those three and `tashas-hideous-laughter`. Copy the field shapes from the live API once; tests must never fetch it.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The stat calculation and the single model call. Both are shared by US1 and US3.

**⚠️ CRITICAL**: US1 and US3 can't start until this phase is done. US2 and US4 don't depend on it.

- [X] T003 [P] Create app/utils/characterDerive.ts exporting `deriveStats(character: CharacterData): CharacterData`, which returns a new object (no mutation). Per research R3 it sets:
  - the six `<ability>Mod` fields to `calculateModifier(score)`, formatted `+n` / `-n` (with `+0` for zero);
  - `proficiencyBonus` to `+${calculateProficiencyBonusFromLevel(String(calculateTotalLevel(character)))}`;
  - every key of `skillToAbility`, so `skills[k]` always has all 18 keys. `value` = that ability's mod + (`proficient` ? PB : 0) + (`bonus` ?? 0), and `proficient` and `bonus` are kept;
  - all six `savingThrows` keys (`strength`…`charisma`) by the same formula;
  - `initiative` = DEX mod + `initiativeBonus` (read from an optional numeric `initiativeBonus` on the input, default 0);
  - `spellSaveDC` = `String(8 + PB + castMod)` and `spellAttackBonus` = signed `PB + castMod`, only when `spellcastingAbility` (trimmed, case-insensitive) is one of STR/DEX/CON/INT/WIS/CHA. Otherwise leave both unchanged.
  
  Reuse `calculateModifier`, `calculateProficiencyBonusFromLevel`, `calculateTotalLevel` and `skillToAbility` from app/utils/characterUtils.ts.
- [X] T004 [P] Create tests/characterDerive.test.ts using `sampleCharacter` from tests/fixtures/sampleCharacter.ts. Cover:
  - mods for scores 8 → `-1`, 10 → `+0` and 17 → `+3`;
  - every skill and save value;
  - an expertise skill (`bonus` = PB) counting PB twice;
  - a multiclass `classes` total of 5 giving PB `+3`;
  - initiative with `initiativeBonus: 5`;
  - spell DC and attack for `spellcastingAbility: 'WIS'`, and unchanged DC and attack for `''`;
  - the input object not being mutated.
- [X] T005 Add a model-call helper to app/routes/api.character.tsx: `async function callModel(apiKey: string, messages: ChatMessage[]): Promise<{ content: string; usage: unknown; model: string }>`.
  - It makes **one** `fetch` to `https://openrouter.ai/api/v1/chat/completions` with the existing headers and body `{ models: ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'openrouter/free'], max_tokens: 8192, reasoning: { effort: 'low' }, response_format: { type: 'json_object' }, messages }`. It sends **no `tools`** key.
  - It keeps the existing 401/403 mapping to the "Invalid or expired API key" response. Throw a typed error that the action turns into that 401.
  - After each call it logs exactly one line: `console.log('⏱️ model call', { ms, model: data.model, prompt_tokens, completion_tokens, reasoning_tokens: usage?.completion_tokens_details?.reasoning_tokens })`.
- [X] T006 Add `parseModelReply(content: string): Record<string, unknown>` to app/routes/api.character.tsx, following the "Parsing order" step 1 in specs/004-faster-character-generation/contracts/ai-replies.md:
  - try `JSON.parse(content.trim())` first;
  - if that fails, use the existing code-block / outermost-`{…}` extraction with trailing-comma removal (moved from the current inline code into this function);
  - throw `Failed to parse character data: …` if both fail.

**Checkpoint**: derived stats are tested, and one-call plumbing exists. The action isn't wired to them yet.

---

## Phase 3: User Story 1 - Generate a new character quickly (Priority: P1) 🎯 MVP

**Goal**: a new character comes from exactly one AI request with a compact draft, and the server fills in every derived number.

**Independent Test**: the route test proves one OpenRouter `fetch` per new character, with no `tools` and with `reasoning` and `response_format`. Manually, quickstart step 3 P1/P3/P4 shows a complete sheet with correct math (quickstart step 4, items 1–3 and 5).

### Tests for User Story 1

- [X] T007 [P] [US1] Create tests/characterDraft.test.ts with a `completeDraft` suite:
  - the CharacterDraft example from specs/004-faster-character-generation/contracts/ai-replies.md becomes a `CharacterData` with all 18 `skills` keys, where `stealth`, `perception`, `survival` and `insight` are `proficient: true` and the rest `false`;
  - `savingThrows.strength` / `.dexterity` are proficient;
  - `currentHitPoints === hitPointMaximum`;
  - `class` / `level` / `subclass` are synced from the single `classes` entry;
  - spells become `{ name, level: '1', school: '', castingTime: '', range: '', duration: '', description: '' }`;
  - an old-shape reply (with `class` / `level` strings and a `skills` map, no lists) still completes;
  - an unknown skill key `"deception "` is trimmed to `deception`, and `"flying"` is dropped.
- [X] T008 [P] [US1] Extend tests/api.character.test.ts with a `describe('new character')` block:
  - stub `fetch` to return `{ model: 'z-ai/glm-5.3:free', choices: [{ message: { content: JSON.stringify(<CharacterDraft example>) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }`;
  - assert `fetch` was called **once** with the openrouter URL;
  - assert the parsed request body has `reasoning.effort === 'low'`, `response_format.type === 'json_object'`, `max_tokens === 8192` and no `tools` key;
  - assert the response JSON `choices[0].message.content` parses to a character with `dexterityMod === '+3'` and `proficiencyBonus === '+3'`, and that `modelCalls === 1`;
  - a second test: a reply whose content is wrapped in a ```json fence still parses.
  
  Keep the existing key tests passing.

### Implementation for User Story 1

- [X] T009 [P] [US1] Rewrite app/utils/characterPrompt.ts. Remove `buildCharacterGenerationPrompt` and export `buildNewCharacterSystemPrompt(): string`. The new prompt states, **once**:
  - "Return ONE JSON object only", followed by the CharacterDraft field list from specs/004-faster-character-generation/data-model.md, including the rule "`classes` is always an array, even for one class";
  - the multiclass rule (`/`, "and", or levels split across classes means several `classes` entries; never merge levels);
  - the spell-level limits by total level from the current system prompt in app/routes/api.character.tsx;
  - "spells and cantrips: names only, as `{ \"name\": string, \"level\": number }`";
  - "do NOT include ability modifiers, skills, savingThrows, initiative, proficiencyBonus, spellSaveDC, spellAttackBonus or spell details";
  - "include 4-6 important class and racial features"; and "match personality, background and story to the prompt".
  
  Keep the prompt under ~80 lines, with no emoji banners.
- [X] T010 [US1] Create app/utils/characterDraft.ts.
  - Export `type SpellPick = { name: string; level?: number }`, `type CharacterDraft` (fields per data-model.md) and `completeDraft(draft: Record<string, unknown>): CharacterData`. Follow the "Validation and normalising (completeDraft)" rules in data-model.md exactly:
    - drop unknown skill keys, trimming first;
    - missing strings become `''`, and missing arrays become `[]`;
    - `currentHitPoints` = `hitPointMaximum`, and `temporaryHitPoints` = `''`;
    - build the full `skills` and `savingThrows` maps from `skillProficiencies` / `savingThrowProficiencies`, and give `expertise` skills `bonus` equal to the PB for the total level;
    - `featuresAndTraits` = `''`;
    - when `classes` is missing but `class`/`level` are present, convert it the way `migrateCharacterData` does;
    - when the lists are missing but a `skills` / `savingThrows` map is present, keep the map's `proficient` flags.
  - Map each `SpellPick`, or a bare string, to the unknown-spell shape from research R2: `{ name, level: String(level ?? ''), school: '', castingTime: '', range: '', duration: '', description: '' }`.
  - Copy `initiativeBonus` through so `deriveStats` can read it.
  - Do not call `deriveStats` here.
- [X] T011 [US1] In app/routes/api.character.tsx, rewrite the **new-character path**, the branch where `existingCharacter` is null:
  - build `messages = [{ role: 'system', content: buildNewCharacterSystemPrompt() }, { role: 'user', content: String(prompt) }]`;
  - call `callModel` (T005) once, then `parseModelReply` (T006), then `completeDraft` (T010), then `deriveStats` (T003);
  - return `{ choices: [{ message: { content: JSON.stringify(character) } }], modelCalls: 1 }`, per specs/004-faster-character-generation/contracts/api-character.md.
  
  Leave the level-up branch working as it does today until US3 (T024).
- [X] T012 [US1] In app/routes/api.character.tsx, remove from the new-character path:
  - the inline base system prompt string;
  - `validateCharacterSpells` and its call;
  - the debug logs that print the raw response, the parsed JSON and the first 500 characters of content.
  
  Keep the `📝 Received Form Data` summary log and the T005 timing line.
- [X] T013 [US1] In app/hooks/useCharacterGenerator.ts:
  - post the player's raw text, with `formData.append('prompt', userPrompt.trim())`, for new characters, and remove the `buildCharacterGenerationPrompt` import;
  - delete the three `raceDescription` / `classDescription` / `subclassDescription` default lines, because the server now guarantees strings.
  
  Keep `convertLegacyFeatures` and `processSpellAttackTypes`.
- [ ] T014 [US1] Run `pnpm test` and `pnpm typecheck`. Then run quickstart.md step 3 for P1, P3 and P4 on the dev server (`.claude/launch.json`). Confirm one `⏱️ model call` line per generation, and that the step 4 math checks pass.

**Checkpoint**: new characters are produced in one call with correct derived numbers. Spells show names and level only until US2.

---

## Phase 4: User Story 2 - Correct spell details without the AI writing them out (Priority: P1)

**Goal**: spell and cantrip details come from SRD reference data, looked up in parallel and cached, and never block generation.

**Independent Test**: tests/spellLookup.test.ts passes with stubbed `fetch`. Manually, P2 (the level 5 wizard) shows full spell details that match the dnd5e-api (quickstart step 4, item 4) and still works when the API is unreachable (quickstart step 6).

### Tests for User Story 2

- [X] T015 [P] [US2] Create tests/spellLookup.test.ts using tests/fixtures/srdSpells.ts. Cover:
  - `spellIndex("Tasha's Hideous Laughter") === 'tashas-hideous-laughter'` and `spellIndex('  Fire Bolt ') === 'fire-bolt'`;
  - `toCharacterSpell(fireball, { totalLevel: 5, spellSaveDC: '15' })` gives `level: '3'`, `school: 'Evocation'`, components ending in `(<material>)`, `damage: '8d6 fire'`, `saveDC: 'DEX 15'` and a non-empty `higherLevels`;
  - `toCharacterSpell(fireBolt, { totalLevel: 5 })` gives `damage: '2d10 fire'`;
  - `enrichSpells` replaces known names, keeps an unknown name (`fetch` 404 on the index, and not in the list) as the unknown-spell shape, and keeps every name when `fetch` rejects (unreachable);
  - two `enrichSpells` calls for the same name cause only one `fetch` for that index (the cache);
  - all lookups start before any resolves (parallel).
  
  Reset the cache between tests with an exported `__resetSpellCache()`.

### Implementation for User Story 2

- [X] T016 [US2] Create app/utils/spellLookup.server.ts, per research R2.
  - Export `spellIndex(name)`: lowercase, trim, remove `'` and `’`, replace runs of non-`[a-z0-9]` with `-`, and trim leading and trailing `-`.
  - Export `lookupSpell(name): Promise<SrdSpell | null>`:
    - it calls `GET https://www.dnd5eapi.co/api/spells/{index}` with `signal: AbortSignal.timeout(4000)`;
    - on a 404, it loads `GET /api/spells` once (cached as a promise), finds a case-insensitive exact-name match and fetches that index;
    - any error or timeout gives `null`;
    - results are cached in a module-level `Map<string, Promise<SrdSpell | null>>`.
  - Export `toCharacterSpell(srd, { totalLevel, spellSaveDC })`, using the mapping table in research.md R2.
  - Export `enrichSpells(character: CharacterData, onlyNames?: Set<string>): Promise<CharacterData>`. It looks up every entry of `cantrips` and `spells` (or only those in `onlyNames`) with `Promise.all`, replaces found entries and leaves the rest untouched.
  - Export `__resetSpellCache()` for tests.
- [X] T017 [US2] In app/routes/api.character.tsx's new-character path, change the pipeline to `completeDraft` → `deriveStats` → `await enrichSpells(character)`. Enrichment runs **after** `deriveStats`, so `saveDC` strings use the final derived `spellSaveDC` and the total level is known for cantrip damage. `enrichSpells` changes no derived numbers.
- [X] T018 [US2] Update the stubbed `fetch` in tests/api.character.test.ts's new-character block (T008):
  - route `dnd5eapi.co` URLs to tests/fixtures/srdSpells.ts bodies, and OpenRouter URLs to the draft;
  - assert that `fireball` in the returned character has a non-empty `description`;
  - assert that the OpenRouter URL was still fetched exactly once.
- [ ] T019 [US2] Run quickstart.md step 3 for P2 and step 6 (unreachable API, unknown spell). Confirm the spell details match the SRD, and that generation succeeds when lookups fail.

**Checkpoint**: US1 and US2 together give the full new-character speed-up (SC-001, SC-002, SC-003, SC-006).

---

## Phase 5: User Story 3 - Fast level-ups (Priority: P2)

**Goal**: a level-up returns a small change set that the server merges, and clarifications still work.

**Independent Test**: tests/characterDraft.test.ts covers `applyLevelUp`, and the route tests cover the merge and the clarification pass-through. Manually, quickstart step 5 (Fighter 2 → 3) shows a subclass question, then a merged level 3 sheet with untouched fields identical.

### Tests for User Story 3

- [X] T020 [P] [US3] Add an `applyLevelUp` suite to tests/characterDraft.test.ts, starting from `sampleCharacter` (Ranger 3). Cover:
  - `set.classes` replaces the array, and `level` / `class` / `subclass` re-sync;
  - `set.hitPointMaximum` from `'28'` to `'36'` raises `currentHitPoints` by 8;
  - `add.features` appends, and a same-name feature replaces the old one;
  - `add.spells` appends and skips a same-name spell;
  - `remove.features` / `remove.spells` remove by case-insensitive name;
  - `add.skillProficiencies: ['stealth']` sets `proficient: true`, and `remove.skillProficiencies` sets it `false`;
  - `add.expertise` sets `bonus` = PB;
  - every field not named in the change set is deep-equal to the input (FR-010);
  - the input is not mutated.
- [X] T021 [P] [US3] Add a `preserveImpliedBonuses` test to tests/characterDerive.test.ts. A level 3 character with `stealth: { proficient: true, value: '+7' }`, DEX 16 and PB +2 gets `bonus: 2`. After it moves to level 5 (PB +3), `deriveStats` gives `stealth.value === '+8'` (DEX +3, PB +3, the kept +2).
- [X] T022 [P] [US3] Add a `describe('level-up')` block to tests/api.character.test.ts:
  - with `existingCharacter` = `sampleCharacter` and a stubbed reply equal to the LevelUpChangeSet example in specs/004-faster-character-generation/contracts/ai-replies.md, the response character has the new `classes`, the new features and the original `characterName`, `equipment` and `personalityTraits`;
  - a stubbed clarification reply is returned unchanged in `choices[0].message.content`;
  - with `messages` history posted, the OpenRouter body's `messages` are `[system, ...history]`;
  - each case makes exactly one OpenRouter `fetch` and sends no `tools`.

### Implementation for User Story 3

- [X] T023 [P] [US3] Add `buildLevelUpSystemPrompt(): string` to app/utils/characterPrompt.ts. It states once:
  - reply with a clarification (shape from contracts/ai-replies.md) when a player choice is needed and not given, for a subclass, an ASI or feat, or new spells. For a subclass, list the official subclass options from your knowledge of the Player's Handbook and other official books;
  - otherwise reply with `{ "type": "levelUp", "set", "add", "remove" }` holding **only** what changes. `classes` is always sent whole in `set`; spells go by name only; no derived numbers;
  - after the player answers, apply their choice and return the change set.
- [X] T024 [US3] Add `applyLevelUp(existing: CharacterData, change: Record<string, unknown>): CharacterData` to app/utils/characterDraft.ts. Follow the merge rules table in specs/004-faster-character-generation/data-model.md exactly:
  - `set` keys replace values (only keys that exist on CharacterData, or `initiativeBonus`), and `classes` replaces the whole array;
  - `add.features` / `add.attacks` append, replacing same-name entries; `add.cantrips` / `add.spells` append the unknown-spell shape, skipping same-name entries;
  - `add.skillProficiencies` / `add.expertise` / `add.savingThrowProficiencies` set `proficient: true` / `bonus = PB`;
  - `remove.features` / `cantrips` / `spells` / `attacks` remove by case-insensitive name; `remove.skillProficiencies` / `expertise` set `proficient: false` / clear the bonus;
  - `currentHitPoints` goes up by the `hitPointMaximum` delta;
  - `level` / `class` / `subclass` re-sync from `classes`.
  
  Return a new object, plus the set of newly added spell names, so they can be enriched.
- [X] T025 [US3] Add `preserveImpliedBonuses(character: CharacterData): CharacterData` to app/utils/characterDerive.ts, per research R3. For each skill and save with no `bonus`, compute `implied = parse(value) − (mod + (proficient ? PB : 0))` from the character's **current** scores and level, and set `bonus = implied` when `implied > 0`.
- [X] T026 [US3] Rewrite the **level-up path** in app/routes/api.character.tsx:
  - `system = buildLevelUpSystemPrompt()`; messages = the posted `messages` history if present, otherwise one user message `Existing character:\n${JSON.stringify(existingCharacter)}\n\nLevel-up request: ${prompt}`;
  - call `callModel` once, then `parseModelReply`;
  - a reply with `type === 'clarification'` is returned unchanged with `modelCalls: 1`;
  - a reply with `type === 'levelUp'` (or one with a `set` key) goes through `preserveImpliedBonuses(existing)`, then `applyLevelUp`, then `deriveStats`, then `enrichSpells(merged, addedNames)`, and is returned as in T011;
  - any other reply gives a 500 with "Failed to parse character data".
  
  Update the first-user-message text in app/hooks/useCharacterGenerator.ts (`firstUserMessage`) to the same wording, so the clarification history matches.
- [X] T027 [US3] Delete the remaining tool machinery from app/routes/api.character.tsx: the `tools` array, `executeTool`, the `while` loop, `ToolArgs`, `ToolCall`, `AssistantMessage` and the `../utils/dnd5e-api` import. Keep `ChatMessage` as `{ role: 'system' | 'user' | 'assistant'; content: string }`.
- [ ] T028 [US3] Run `pnpm test`, then quickstart.md step 5 on the dev server. Confirm the subclass question, the merged sheet and unchanged fields, and that the level-up time is below the P4 new-character time (SC-004).

**Checkpoint**: every AI path is a single call with no tools.

---

## Phase 6: User Story 4 - No wasted lookups (Priority: P3)

**Goal**: no extra AI request is ever made for a name the reference data doesn't know (FR-013).

**Independent Test**: `grep -rn "web_search\|webSearchDnD5e" app` returns nothing, and the spell-lookup tests (T015) show an unknown name makes no OpenRouter call.

- [X] T029 [US4] Delete app/utils/dnd5e-api.ts, which holds `webSearchDnD5e`, `searchSpells`, `searchFeats`, `searchEquipment`, `getClassFeatures`, `getSubclasses` and `validateSpell` / `validateFeat`. Nothing imports it after T027. Confirm with `grep -rn "dnd5e-api" app tests owlbear-extension/src`, which must print nothing. *If US4 is done before US3, instead delete only `webSearchDnD5e` and the three `if (apiKey) { … webSearchDnD5e … }` fallback blocks (each returning `[]` instead), and leave the file's deletion to after T027.*
- [X] T030 [US4] Add a case to tests/spellLookup.test.ts: `enrichSpells` with an unknown spell makes no `fetch` to any `openrouter.ai` URL.

**Checkpoint**: all four stories are done.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T031 [P] Update README.md (the section that describes how generation works, if any) to say that generation is a single AI call, with spell details from the D&D 5e SRD API. Check for any `tools` or "web search" wording and remove it.
- [X] T032 Run `pnpm format`, then `pnpm check`. Fix anything flagged by typecheck, lint, format, tests, both builds or the audit.
- [ ] T033 Run the whole of quickstart.md: steps 3–6 against the T001 baseline. Add a `## Results (this branch)` table with the medians and completion tokens next to the baseline in specs/004-faster-character-generation/quickstart.md, and mark SC-001…SC-008 as met or not met.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none. T001 must run **before** T011 merges, so it measures the old code.
- **Foundational (Phase 2)**: none. It blocks US1 and US3.
- **US1 (Phase 3)**: depends on T003, T005 and T006.
- **US2 (Phase 4)**: T015 and T016 only need T002, so they can be built alongside Phase 2 and US1. T017 and T018 need T011.
- **US3 (Phase 5)**: depends on Phase 2, on T010 (`characterDraft.ts` exists), on T016 (`enrichSpells`) and on T011 (route structure).
- **US4 (Phase 6)**: the file deletion (T029) needs T027. The fallback-only variant in T029 can be done at any time.
- **Polish (Phase 7)**: after all stories.

### Task-level dependencies

- T004 → T003
- T007 → T010
- T008 → T011
- T010 → T003 (it uses PB for expertise)
- T011 → T005, T006, T009, T010, T003
- T012 → T011
- T013 → T009
- T015 → T002, T016
- T017 → T011, T016
- T018 → T008, T017
- T020 → T024
- T021 → T025
- T022 → T026
- T024 → T010
- T026 → T023, T024, T025, T017
- T027 → T026
- T029 → T027
- T030 → T016

### Parallel Opportunities

- T002, T003 and T004 can run together. T009 can too (a different file, needing only the data-model doc).
- In US1: T007, T008 and T009 together.
- In US2: T015 and T016 can start as soon as T002 is done, alongside US1.
- In US3: T020, T021, T022 and T023 together.

---

## Parallel Example: User Story 1

```bash
Task: "T007 completeDraft tests in tests/characterDraft.test.ts"
Task: "T008 new-character route tests in tests/api.character.test.ts"
Task: "T009 buildNewCharacterSystemPrompt in app/utils/characterPrompt.ts"
```

## Parallel Example: User Story 3

```bash
Task: "T020 applyLevelUp tests in tests/characterDraft.test.ts"
Task: "T021 preserveImpliedBonuses test in tests/characterDerive.test.ts"
Task: "T022 level-up route tests in tests/api.character.test.ts"
Task: "T023 buildLevelUpSystemPrompt in app/utils/characterPrompt.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. T001 baseline, then Phase 2.
2. Phase 3 (US1). **Stop and validate**: one call per new character, with correct math. Level-ups still use the old path at this point.
3. This is shippable: most of the time saving comes from removing the tool rounds and the derived fields.

### Incremental Delivery

1. US1, then US2 (spell details from the SRD: the biggest cut in output size) gives the full new-character speed-up.
2. US3 (level-up change sets) removes the last tool loop.
3. US4 deletes the dead lookup module.
4. Polish: `pnpm check` and the measured results against the baseline.

---

## Notes

- **Merged with model selection (PR #9):** the single call uses the player's chosen model list (`app/utils/models.ts`) and keeps PR #9's 402 and paid-model-unavailable errors. `reasoning: { effort: 'low' }` is sent only to the free models: on Claude via OpenRouter it would turn thinking *on*. This spec folder was renumbered from 003 to 004, because `specs/003-model-selection` already exists.

- **Implementation status (2026-12-26):** all code tasks are done and `pnpm check` passes (101 tests). T001, T014, T019, T028 and T033 are still open: they need live runs with a real OpenRouter key (the baseline on `master` and the timed runs on this branch). T014's automated part (`pnpm test`, `pnpm typecheck`) passes.
- **Changes from the plan:** the dnd5e-api base is `/api/2014/spells` (the old path now redirects), and `damage` is an array in that API. The spell lookup also matches names that differ only in spacing or punctuation ("Fire Ball" → Fireball). Shared model replies live in `tests/fixtures/drafts.ts`.

- Commit after each checkpoint. A worktree branch is already in use: `claude/dnd-character-gen-optimization-3e1a89`.
- Tests are written alongside or before each implementation task, and must fail before it lands where practical.
- Never call the real OpenRouter or dnd5e-api from tests. Manual quickstart runs need a key and network access.
