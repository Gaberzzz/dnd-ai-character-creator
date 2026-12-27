# Quickstart: Validate Faster Character Generation

The contracts are in [contracts/](./contracts/) and the shapes in [data-model.md](./data-model.md).

## Prerequisites

- Node 22 and pnpm 9 (`.nvmrc`, `packageManager`).
- An OpenRouter key, either in `OPENROUTER_API_KEY` for the dev server or typed into the page.
- Network access to openrouter.ai and www.dnd5eapi.co. This is needed only for the manual runs; the automated tests stub both.

## 1. Automated checks

```bash
pnpm install
```

```bash
pnpm test
```

```bash
pnpm check
```

**Expected**: all tests pass, including the new suites for derived stats, the level-up merge and the spell mapping, plus the updated route tests. In particular, the route tests show:
- exactly **one** OpenRouter `fetch` per new character, and per level-up step;
- the OpenRouter request body has `reasoning` and `response_format`, and **no** `tools`;
- a level-up reply of `{ "type": "levelUp", … }` comes back as a full character, with untouched fields identical to the input;
- a clarification reply passes through unchanged.

## 2. Capture a baseline (before the change)

On `master`, run the dev server (`.claude/launch.json` → `pnpm dev`). Generate each prompt below **5 times**, and note the wall-clock time from pressing Generate until the sheet shows. Also note the number of `📤 Sending Request to OpenRouter` lines in the server log for each run.

| # | Prompt |
|---|---|
| P1 | `level 5 half-elf ranger who hunts undead` |
| P2 | `level 5 tiefling wizard, evoker, bookish and arrogant` |
| P3 | `cleric 1/divine soul sorcerer 1, human, wandering healer` |
| P4 | `level 3 dwarf fighter, battle master` |

## 3. Measure after the change

On this branch, repeat the same runs. Each request now logs one summary line: duration, prompt, completion and reasoning tokens, and the model that answered.

**Expected outcomes**:

| Check | Target (spec) |
|---|---|
| OpenRouter requests per new character | exactly 1 (SC-001) |
| Median time per prompt vs baseline | ≥ 50% lower (SC-002) |
| Completion tokens for P2 vs baseline | ≥ 40% lower (SC-003) |
| No dnd5e-api or OpenRouter "web search" call on an unknown name | none in the log (SC-007) |

Free models vary run to run, so compare medians, not single runs.

## 4. Sheet correctness spot-checks

For each generated character:
1. The ability modifiers match ⌊(score − 10)/2⌋.
2. Each skill = its ability mod + PB if proficient, + PB again for expertise. Each save is the same, without expertise.
3. Initiative = DEX mod (+ Alert bonus if taken).
4. On P2, each spell's description, range and components match the dnd5e-api entry for that spell.
5. On P3, the sheet shows both classes with level 1 each, and PB +2.

## 5. Level-up flow

1. Import `tests/fixtures/sampleCharacter.ts`'s character, or generate P4 at level 2 (`level 2 dwarf fighter`).
2. Press **Level Up** and submit `Level up 1 level of Fighter`.
3. **Expected**: a subclass question with several official options appears (one request in the log).
4. Pick one. **Expected**: a level 3 sheet appears (one more request).
   - Name, backstory, equipment and existing features are unchanged.
   - HP maximum and hit dice went up.
   - PB stays +2 and the skills are recalculated.
   - The time taken is less than generating P4 from scratch (SC-004).

## 6. Resilience

- **Reference data unreachable:** with the dnd5e-api blocked (e.g. a bad `DND5E_API_BASE` in a local edit, or offline), P2 still produces a sheet. The spells show their names and the details are empty.
- **Unknown spell:** a prompt that names a homebrew spell shows that spell by name and does not fail.
- **Saved characters:** a character saved before this change imports, displays and levels up without errors (SC-008).
