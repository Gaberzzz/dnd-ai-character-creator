# Data Model: Faster Character Generation

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

`CharacterData` (`app/types/character.ts`) stays the saved and displayed shape. Its format is unchanged, so old saves still load (SC-008). This feature adds three working shapes that exist only on the server during one request. The JSON the model must emit is in [contracts/ai-replies.md](./contracts/ai-replies.md).

## Flow

```text
new character:  player prompt ─► model ─► CharacterDraft ─► completeDraft ─► deriveStats ─► enrichSpells ─► CharacterData
level-up:       CharacterData + request ─► model ─► Clarification ─► (player answers, repeat)
                                                 └► LevelUpChangeSet ─► applyLevelUp ─► deriveStats ─► enrichSpells (added only) ─► CharacterData
```

## CharacterDraft (model output, new character)

`CharacterData` minus the derived and looked-up values, plus compact proficiency lists.

| Field | Type | Notes |
|---|---|---|
| characterName, playerName, race, raceDescription, background, alignment, experiencePoints | string | as today |
| classes | `{ name, subclass, level: number }[]` | **always** this array, single class included (one entry); `class`, `level` and `subclass` are filled from it for compatibility |
| classDescription, subclassDescription | string | single class only; may be empty |
| strength … charisma | string (score 3–20) | the six scores; **no `…Mod` fields** |
| armorClass, speed, hitPointMaximum, hitDice | string | AI's call (spec Assumptions) |
| initiativeBonus | number? | e.g. Alert; default 0 |
| skillProficiencies | string[] | skill keys from `skillToAbility` |
| expertise | string[]? | subset of skillProficiencies |
| savingThrowProficiencies | string[] | ability names, lowercase |
| personalityTraits, ideals, bonds, flaws | string | |
| features | `Feature[]` | as today |
| equipment | string | |
| attacks | `{ name, atkBonus, damage }[]` | as today |
| cantrips, spells | `SpellPick[]` | names only |
| spellcastingAbility | `'INT' \| 'WIS' \| 'CHA' \| ''` | |
| cp, sp, ep, gp, pp | string | |

**Validation and normalising (completeDraft)**:
- Unknown skill keys in the lists are dropped. A key like `"deception "` is trimmed.
- Missing strings become `''`. Missing arrays become `[]`.
- `currentHitPoints` = `hitPointMaximum`. `temporaryHitPoints` = `''`.
- `skills` and `savingThrows` maps are built with all 18 and all 6 keys. `proficient` comes from the lists. `bonus` = PB for expertise.
- `featuresAndTraits` = `''`.
- When `classes` is missing but `class`/`level` are present (a model that ignored the schema), it is converted the same way `migrateCharacterData` does.

## SpellPick

`{ name: string; level?: number }`. A bare string is also accepted and treated as `{ name }`.

## SpellRef (looked up, cached)

The dnd5e-api spell fields used in the mapping table in [research.md](./research.md) (R2). The cache key is the index derived from the name. The cache value is `Promise<SpellRef | null>`, where `null` means unknown or unreachable.

## LevelUpChangeSet (model output, level-up)

| Field | Type | Merge rule |
|---|---|---|
| type | `'levelUp'` | discriminator |
| set | `Partial<CharacterDraft scalars>` incl. `classes` | each key replaces the existing value; `classes` replaces the whole array |
| add.features | `Feature[]` | appended; same-name entry replaced |
| add.cantrips / add.spells | `SpellPick[]` | appended after enrichment; same-name skipped |
| add.attacks | attack[] | appended; same-name replaced |
| add.skillProficiencies / add.expertise / add.savingThrowProficiencies | string[] | set `proficient: true` / `bonus = PB` |
| remove.features / cantrips / spells / attacks | string[] (names) | removed, case-insensitive |
| remove.skillProficiencies / expertise | string[] | `proficient: false` / bonus cleared |

Fields not mentioned keep their exact value (FR-010). After merging:
- `currentHitPoints` goes up by the same amount `hitPointMaximum` went up.
- `level`, `class` and `subclass` are re-synced from `classes`, for single-class saves.

## Clarification (unchanged)

`{ type: 'clarification', question: string, options: string[], context?: string }`

## Derived values (deriveStats)

These are always overwritten from inputs:
- the six `…Mod` fields;
- `proficiencyBonus`;
- `initiative`;
- every `skills[k].value` and `savingThrows[k].value`;
- `spellSaveDC` and `spellAttackBonus`, when `spellcastingAbility` is set.

Formulas are in research R3. Before recalculating an existing character, the bonuses implied by its current values are kept (R3).
