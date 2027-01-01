# Contract: Roll Results

What the pop-up, the history, other players and the Owlbear extension receive.

## d20 rolls

| Mode | Dice | Modifier | Breakdown | `natural` |
|---|---|---|---|---|
| normal | 15 | +7 | `15 + 7 = 22` (as today) | – |
| normal | 20 | +7 | `20 + 7 = 27 (natural 20)` | 20 |
| normal | 1 | +7 | `1 + 7 = 8 (natural 1)` | 1 |
| advantage | 9, 15 | +7 | `15 + 7 = 22 (advantage: 15 over 9)` | – |
| disadvantage | 9, 15 | +7 | `9 + 7 = 16 (disadvantage: 9 over 15)` | – |
| advantage | 12, 12 | +0 | `12 + 0 = 12 (advantage: 12 over 12)` | – |
| advantage | 20, 6 | +7 | `20 + 7 = 27 (natural 20; advantage: 20 over 6)` | 20 |
| disadvantage | 20, 6 | +7 | `6 + 7 = 13 (disadvantage: 6 over 20)` | – |

- Everything before the bracket is exactly today's text, including for negative modifiers.
- Custom rolls: `d20+5` showing 20 gives `[20] + 5 = 25 (natural 20)`. `2d20`, `d12` and others never have a note.

## Crit damage

| Text | Rolled | Range |
|---|---|---|
| `1d8 + 4` | 2d8 + 4 | 6–20 |
| `1d8 + 4 slashing + 2d6 fire` | 2d8 + 4 slashing + 4d6 fire | 10–44 |
| `1 + 3 bludgeoning` | 1 + 3 | 4 |
| `1d8 + 3 slashing (+2 while raging)` | 2d8 + 3, note not included | 5–19 |
| `60d6` | 120d6 | 120–720 |
| `special` | refused, with the same message as normal damage | – |
| Sneak Attack `2d6` | 4d6 | 4–24 |
| Divine Smite, 2nd level, `3d8` | 6d8, one slot spent | 6–48 |
| Brutal Critical `1d12` | 1d12, not doubled | 1–12 |

The name ends in "(Crit damage)" instead of "(Damage)", except for features that only apply to crits.

## Functions

- `rollAbilityCheck`, `rollSavingThrow`, `rollSkillCheck` and `rollAttack` take an optional last argument, `mode`.
- `rollDamage(name, text, sides?, crit?)` still returns `null` for text it can't read.
- `rollHealing` doesn't change.

## `/api/rolls` and the Owlbear extension

- The route and the extension's code don't change. A shared roll may carry `natural`, and readers that don't know it ignore it.
- One roll with advantage is one shared roll.
