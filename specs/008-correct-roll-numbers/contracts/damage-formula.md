# Contract: Damage and Healing Formulas

## What can be read

```text
formula  = ["+" | "-"] term { ("+" | "-" | "plus") term }
term     = (dice | number) { word }
dice     = [count] "d" sides
word     = a damage type, or: damage, magical, magic, nonmagical, silvered, healing,
           hp, hit, points, temporary, temp, or, and
```

- Capitals and spaces don't matter. "−" and "–" count as "-", and "/" separates words.
- Text in `( )` is removed before reading and kept as a note. A bracket without its pair makes the text unreadable.
- Damage types: acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing, thunder.

## Results

| Text | Range | Example breakdown |
|---|---|---|
| `1d8 + 4 slashing` | 5–12 | `[5] + 4 = 9` (as today) |
| `1d8` | 1–8 | `[5] = 5` (as today) |
| `1d8 + 4 slashing + 2d6 fire` | 7–24 | `[5] + 4 slashing + [3 + 6] fire = 18` |
| `1d6 + 1d4 + 3` | 5–13 | `[5] + [2] + 3 = 10` |
| `1 + 3 bludgeoning` | 4 | `1 + 3 = 4` |
| `70` | 70 | `70` |
| `1d8 + 3 slashing (+2 while raging)` | 4–11 | `[5] + 3 = 8 (not included: +2 while raging)` |
| `1d4 - 3` | 0–1 | `[1] - 3 = 0 (can't go below 0)` |
| `2d6 fire or cold` | 2–12 | `[3 + 6] = 9` |

Types are labelled only when there is more than one group.

## Refused

Empty text, `special`, `varies`, `half`, `—`, `weapon damage`, `1d8 + STR slashing`, `1d8 + PB`, `2d6 per level`, `1d8 slashing or 1d10`, `1d8 1d6`, `1d8 x 2`, `1d8 +`, `1d8+3+`, `+`, `1d`, `2d6 + 1d`, `0d6`, `101d6`, `1d1`, `1d1001`, `1d6.5`, `1d8 + (3`.

A refused roll makes no dice, no history entry and no request to `/api/rolls`.

## Functions

- `rollDamage(name, text, sides?)` and `rollHealing(name, text, modifier?)` return a roll, or `null` when refused.
- `sides` replaces the sides of the first dice term.
- `modifier` is **added** to flat amounts in the text. Today it replaces them.
- `rollCustomFormula` doesn't change.

## Alternate die

For a spell whose die depends on the target, the second choice is the main damage with the other die: `2d8 necrotic` gives `2d12 necrotic`. A saved `altDamage` is ignored.
