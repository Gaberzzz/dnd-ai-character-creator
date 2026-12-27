# Research: Faster Character Generation

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-26

Each decision answers an open question from the plan's Technical Context.

## R1. Drop the tool loop entirely, including for level-ups

**Decision**: Remove the agentic tool loop and every tool from `/api/character`. New characters and level-ups each make one OpenRouter request per user action. A clarification answer is a new action, so it makes one more request.

**Rationale**:
- Every tool round is a full model call that re-sends the system prompt and history. That is the main cost (spec SC-001).
- The tools add little. `get_class_features` returns only names and URLs for all 20 levels. The model then writes features itself anyway.
- `get_subclasses` is the only tool that shapes a level-up answer. But the dnd5e-api only holds SRD data, which has **one subclass per class** (Champion, Thief, Evocation, …). The model's own list of official subclasses is more complete. FR-011 ("the official subclass list") is better served by the model's knowledge.
- With no tools, `executeTool`, `searchFeats`, `searchEquipment`, `getClassFeatures`, `getSubclasses` and `webSearchDnD5e` are no longer used. Deleting them satisfies FR-013 by construction.

**Alternatives considered**:
- *Keep tools only for level-ups, capped at 2 rounds.* This still adds a round for a list that is worse than the model's.
- *Prefetch class data server-side and inject it into the prompt.* This means more input tokens for data the model doesn't need. Rejected.

## R2. Spell details come from the dnd5e-api by direct index lookup, cached in memory

**Decision**: The model returns spells as `{ "name": string, "level"?: number }`. The server turns each name into a dnd5e-api index: lowercase, apostrophes removed, other non-alphanumerics become `-`, and runs are collapsed. For example, "Tasha's Hideous Laughter" becomes `tashas-hideous-laughter`. It then fetches `GET https://www.dnd5eapi.co/api/2014/spells/{index}` directly. The un-versioned `/api/spells/…` path now answers `301` to `/api/2014/…`, so calling the versioned path saves a redirect on every request.
- **On a 404:** it falls back to matching names with all non-alphanumerics removed (so "Fire Ball" and "Hunters Mark" still match), against the cached spell list (`GET /api/2014/spells`, fetched once).
- **Caching:** results are cached in a module-level `Map<index, Promise<SpellRef | null>>`. A warm serverless instance therefore never refetches, and two concurrent lookups share one request.
- **Concurrency:** all lookups for one character run in parallel with `Promise.all`.
- **Timeout:** each fetch uses `AbortSignal.timeout(4000)`. A failure or timeout resolves to `null`, which means "unknown spell" (FR-005, FR-006).

**Mapping from the API spell object to `CharacterData` spells**:

| CharacterData field | Source |
|---|---|
| `name` | `name` |
| `level` | `String(level)` |
| `school` | `school.name` |
| `castingTime` | `casting_time` |
| `range` | `range` |
| `duration` | `duration` |
| `description` | `desc.join('\n\n')` |
| `higherLevels` | `higher_level.join('\n\n')` (omit if empty) |
| `components` | `components.join(', ')` + ` (${material})` when `material` is present |
| `concentration` | `concentration` |
| `ritual` | `ritual` |
| `damage` | `damage` is an **array** in the 2014 API; use its first entry. Cantrips: the `damage.damage_at_character_level` entry for the highest key ≤ total level; spells: `damage.damage_at_slot_level[level]`; then ` ${damage_type.name.toLowerCase()}`. Omitted when the array is empty |
| `saveDC` | when `dc` is present: `${dc.dc_type.name} ${character.spellSaveDC}` |

The client still adds `attackType` and `altDamage` (the existing `processSpellAttackTypes`).

**Unknown spells**: the entry is kept as `{ name, level: String(aiLevel ?? ''), school: '', castingTime: '', range: '', duration: '', description: '' }`.

**Rationale**:
- A direct index fetch is one small request per spell, and the full list is only fetched on a miss.
- The existing `searchSpells` fetches the full list on every call and then also fetches details.
- Spell data never changes, so a cache without expiry is safe.

**Alternatives considered**:
- *Bundle a static SRD spell JSON (~320 spells, ~600 KB) in the repo.* That is fastest and works offline, but it adds a large file to keep in step. It is a reasonable follow-up if the API proves slow or flaky.
- *Let the model keep writing descriptions.* That is the cost this feature removes (SC-003).

## R3. Derived stats are computed by one pure function, on the server

**Decision**: Add `app/utils/characterDerive.ts` exporting `deriveStats(character): CharacterData`. The server calls it after building a new character and after merging a level-up. It sets:
- `<ability>Mod` from `calculateModifier(score)`, formatted `+n` or `-n`.
- `proficiencyBonus` from `calculateProficiencyBonusFromLevel(totalLevel)`.
- `skills[k].value` = the ability mod (via `skillToAbility`) + (`proficient` ? PB : 0) + (`bonus` ?? 0), for all 18 skills.
- `savingThrows[k].value` = ability mod + (`proficient` ? PB : 0) + (`bonus` ?? 0).
- `initiative` = DEX mod + `initiativeBonus` (a draft-only field, default 0).
- `spellSaveDC` = 8 + PB + casting mod, and `spellAttackBonus` = PB + casting mod, only when `spellcastingAbility` names an ability.

**Expertise**: the draft lists `expertise: string[]`, and those skills get `bonus = PB`. That fits the existing `bonus` field, so the sheet needs no change.

**Preserving bonuses on old characters (level-up)**: before recalculating an existing character, compute the bonus already implied by each skill and save:
`implied = parse(value) − (oldMod + (proficient ? oldPB : 0))`.
When `implied > 0` and no `bonus` is recorded, store it as `bonus`. This keeps Expertise or Jack of All Trades baked into the old `value` (spec edge case "Bonus sources").

**Rationale**:
- Computing on the server keeps the HTTP contract with the browser the same: the server still returns a complete `CharacterData`.
- It keeps the client unchanged apart from removing duplicated defaults.
- The math already exists in `characterUtils.ts`. This feature reuses it.

**Alternatives considered**: *Compute on the client.* That works too, but it splits the "complete the draft" step across two places, and the spell enrichment has to live on the server anyway (cache, CORS-free fetch).

## R4. Level-up returns a change set that the server merges

**Decision**: In level-up mode the model returns either a clarification (unchanged) or:

```json
{ "type": "levelUp", "set": { ... }, "add": { ... }, "remove": { ... } }
```

The full shape is in [contracts/ai-replies.md](./contracts/ai-replies.md).
- **`set`** replaces top-level fields. `classes` is always sent whole, because it is small and avoids index-merge ambiguity. Ability scores, HP, hit dice, AC, speed and the spellcasting fields are other examples.
- **`add` / `remove`** handle the list fields: `features`, `cantrips`, `spells`, `skillProficiencies`, `savingThrowProficiencies`, `expertise`, `attacks`. Removals match by case-insensitive name.

The server merges the change set into `existingCharacter` with `applyLevelUp(existing, changeSet)`. It then runs `deriveStats` and enriches any newly added spells. Fields not named stay as they were (FR-010).

**Rationale**: a typical single-level answer becomes a few hundred tokens instead of the full character (SC-004).

**Alternatives considered**:
- *A JSON Patch (RFC 6902).* It is precise but hard for free models to emit correctly, because of array indices.
- *Deep merge of a partial character.* It can't express removals, and arrays are ambiguous.

## R5. Less reasoning and structured answers through OpenRouter request parameters

**Decision**: Add to each chat-completions request:
- `reasoning: { effort: 'low' }`, which asks reasoning-capable models to spend fewer thinking tokens.
- `response_format: { type: 'json_object' }`.

Lower `max_tokens` from 16384 to 8192, which is enough for a draft that no longer contains spell write-ups or derived numbers.

Keep `provider.require_parameters` at its default (false). OpenRouter then still routes to models or providers that don't support a parameter and ignores it there (spec edge cases). Keep the existing loose JSON extraction as the fallback parser (FR-015).

Keep the same free model list (spec Assumptions).

**Update after merging model selection (PR #9)**: players can now also pick the paid Claude Sonnet 5.6. `reasoning` is sent only when the chosen option is free, because on Anthropic models OpenRouter treats `reasoning.effort` as a request to *enable* extended thinking, which would make the paid model slower and cost more.

**Rationale**:
- These are the documented OpenRouter knobs for this.
- With the default `require_parameters`, unsupported ones never cause a failure.

**Alternatives considered**:
- *`reasoning: { exclude: true }`.* This only hides reasoning from the reply; the model still generates it. So it saves no time.
- *`effort: 'minimal'`.* Not every model accepts it. `low` is the widely supported floor.
- *`json_schema` strict mode.* Free models support it unevenly, and a schema this large slows the providers that do support it.

**Verification note**: the free models change often. The quickstart checks the `usage.reasoning_tokens` / `completion_tokens` numbers in the logs before and after the change, rather than assuming the setting works.

## R6. One prompt source

**Decision**: Move all model instructions into `app/utils/characterPrompt.ts`, as two exported builders:
- `buildNewCharacterSystemPrompt()`: the compact draft schema, multiclass rules and spell-level limits, stated once.
- `buildLevelUpSystemPrompt()`: the change-set schema and the clarification rules.

The user message is the player's raw prompt (new character), or the existing character plus the request (level-up). The browser stops wrapping the prompt (`buildCharacterGenerationPrompt` is removed from the hook) and posts the raw text.

**Rationale**: FR-008. Today two copies of the format with different emphasis are sent together, which wastes input tokens and confuses the model about which to follow.

## R7. Measuring the outcome

**Decision**: Log one line per request, with duration in ms, `usage.prompt_tokens`, `usage.completion_tokens`, `usage.completion_tokens_details.reasoning_tokens` (when present) and the model that answered. The quickstart compares medians over 5 runs per prompt before and after the change (SC-002, SC-003). Remove the existing full-body debug logs (raw response, parsed JSON, tool results).

## R8. Test strategy

**Decision**: Vitest unit tests (node environment, as configured) for the pure modules:
- `deriveStats`: every skill and save, expertise, implied-bonus preservation, multiclass PB.
- `applyLevelUp`: set, add, remove, untouched fields.
- Spell mapping: SRD object to `CharacterData` spell, unknown spell, cantrip damage scaling, using a recorded fixture of a dnd5e-api reply.
- Route tests in `tests/api.character.test.ts`, with `fetch` stubbed:
  - exactly one OpenRouter call for a new character;
  - the request body has `reasoning` and `response_format` and no `tools`;
  - a level-up returns a merged character;
  - a clarification passes through unchanged.

No test calls the real OpenRouter or dnd5e-api.
