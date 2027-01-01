# Data Model: Advantage, Crits and Easy Rolling

Nothing here is saved with the character. `CharacterData`, JSON files and both PDFs don't change.

## Roll mode (this page, until reload)

`'normal' | 'advantage' | 'disadvantage'`. Starts as `normal`.

| Event | Next mode |
|---|---|
| Player picks a mode | that mode |
| Attack, save, skill, ability check or initiative roll | `normal` |
| Damage, healing, hit die or custom roll | unchanged |
| Changing section | unchanged |

## Crit switches (this page, until reload)

The set of attack keys that are on. Starts empty.

| Key | For |
|---|---|
| `attack:<position>` | A weapon or other entry in the attack list |
| `spell:<name>` | A spell or cantrip with an attack roll |

Transitions are in [research.md R6](./research.md). They are pure functions, so they can be tested without a browser.

Attacks that call for a saving throw, and spells without an attack roll, have no key and no switch.

## Roll result and shared roll

One optional field is added to both `RollResult` and `SharedRollResult`:

| Field | Type | Rules |
|---|---|---|
| `natural` | `20`, `1`, or absent | Set only when the d20 that counted shows 20 or 1. Any other value from another player is ignored. |

Existing fields:

| Field | With advantage or disadvantage | Crit damage |
|---|---|---|
| `rolls` | both dice, in the order rolled | every die rolled |
| `modifier` | added once | flat amounts, once |
| `total` | the die that counted plus the modifier | the sum, never below 0 |
| `formula` | as today, `d20+7` | the written text plus ` (crit)` |
| `name` | as today | `Longsword (Crit damage)` |
| `breakdown` | see [contracts/roll-results.md](./contracts/roll-results.md) | as for normal damage |

`natural` is set by the four d20 functions, and by a custom roll of exactly one d20. Damage and healing never set it.

## Bonus damage feature (worked out per attack)

Fields don't change. With the attack's switch on, `label` and each smite option's `label` show doubled dice. `dice` stays the normal amount. Features with `critOnly` are the same either way.
