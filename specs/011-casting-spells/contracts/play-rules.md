# Contract: Casting Rules

Pure functions. Those that take a character and return one give back the same object when nothing changes.

## `app/utils/spellGrowth.ts`

| Function | Does |
|---|---|
| `readGrowth(text)` | The one clear increase in an "At Higher Levels" text, or `null` |
| `grow(formula, growth, level, slot)` | The formula with the increase added, or `null` when it is unclear which dice grow |
| `cantripDamage(spell, totalLevel)` | `{ damage, known }`. Only standard amounts are replaced |

| Formula | Text | Slot | Result |
|---|---|---|---|
| `8d6 fire`, level 3 | increases by 1d6 for each slot level above 3rd | 5 | `10d6 fire` |
| `3d6 fire`, level 2 | increases by 1d6 for every two slot levels above 2nd | 3, 4, 5, 6 | `3d6`, `4d6`, `4d6`, `5d6` |
| `2d10 radiant`, level 2 | increases by 1dl0 for each slot level above 2nd | 3 | `3d10 radiant` |
| `10d6 + 40 force`, level 6 | increases by 3d6 for each slot level above 6th | 7 | `13d6 + 40 force` |
| `2d8 bludgeoning + 4d6 cold`, level 4 | the bludgeoning damage increases by 1d8 | 5 | `3d8 bludgeoning + 4d6 cold` |
| `70`, level 6 | the amount of healing increases by 10 | 7 | `80` |
| any | one more dart, one additional ray, "(your choice)", both types, two increases | any above | unknown |

| Cantrip damage saved | Level | Result |
|---|---|---|
| `1d10 fire`, Fire Bolt text | 1, 4, 5, 10, 11, 17 | `1d10`, `1d10`, `2d10`, `2d10`, `3d10`, `4d10` fire |
| `2d10 fire`, Fire Bolt text | 4 | `1d10 fire` |
| `1d10+4 fire`, Fire Bolt text | 5 | unchanged |
| `1d10 force`, Eldritch Blast text | 5 | unchanged, not known |

## `app/utils/spellRolls.ts`

- `spellLevel(spell, isCantrip)`: 0 for a cantrip, 1–9, or `null` when it can't be read.
- `spellRolls(character, spell, level)`: the rolls in [data-model.md](../data-model.md).
- `castOptions(character, spell, isCantrip)`: the ways to cast, in the order shown, and the reason when no slot fits.

| Spell | Rolls |
|---|---|
| Inflict Wounds, saved with `attackType: none` | attack, damage |
| Moonbeam, Cone of Cold | CON save, damage |
| Vampiric Touch | attack, damage; no healing |
| Cure Wounds, 2nd-level slot, modifier +3 | healing `2d8 + 3` |
| Spiritual Weapon, modifier +3 | attack, damage `1d8 + 3 force` |
| Fireball saved as "DEX 14", character DC 15 | DEX save, DC 15 |
| Save spell with no known ability | DC alone |
| Shield, Hold Person | no damage or healing |

| Notes | When |
|---|---|
| "These dice are for 1st level. See At Higher Levels." | slot above the spell's level, and growth unknown or unclear |
| "This may not include what the cantrip gains at your level." | level 5 or higher, and growth unknown |
| "No spellcasting ability is set, so no modifier is added." | a modifier is needed and the ability can't be read |

Without an "At Higher Levels" text, the first note leaves out its second sentence.

| Reason no slot fits | When |
|---|---|
| "No slots of 3rd level or higher left" | every slot that fits is used, or the character has none that high |
| "This character has no spell slots" | no class gives any |
| "This spell's level isn't known, so no slot can be chosen" | the level can't be read |

## `app/utils/concentration.ts`

| Function | Does |
|---|---|
| `concentrationDC(damage)` | 1–21 → 10, 22 → 11, 30 → 15, 61 → 30, 62 and more → 30 |
| `startConcentration(c, spell, level?)` | Replaces any other. Does nothing at 0 HP |
| `endConcentration(c)` | Removes it with its saves |
| `requestSave(c, damage)` | Adds a save while concentrating |
| `resolveSave(c, passed)` | Answers the oldest save |
| `endingCondition(c)` | The name of the first condition that is on and ends concentration, or `null` |
| `concentrationNotice(before, after)` | The change in words, or an empty text |

## `app/utils/playChanges.ts` and `lifeState.ts`

- New `castSpell(c, spell, how)`: spends at most one slot and starts concentration for a concentration spell. Does nothing when the chosen slot isn't left or is too low.
- `applyDamage`: HP, temporary HP and death saves come out as today. It then asks for a save, or ends concentration at 0 HP.
- `longRest` ends concentration.
- `settleLifeState` also ends concentration when the character isn't up.

## Undo descriptions

| Change | Text |
|---|---|
| Cast | "casting Bless" |
| Save rolled or marked | "concentration save" |
| Ended by hand | "ending Bless" |

For each of these, and for a hit or rest that ends concentration, `undoChange(change(c), entry)` deep-equals `c`.

## Unchanged

`/api/character`, `/api/rolls`, `/api/pdf`, the Owlbear extension, and smites. The PDF mapping uses `cantripDamage`, and nothing else in it changes.
