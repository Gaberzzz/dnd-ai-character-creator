# Data Model: Correct Roll Numbers

## Character (saved)

One optional field is added to `CharacterData`. Generated characters already have it in their saved data.

| Field | Type | Rules |
|---|---|---|
| `initiativeBonus` | number, optional | Added to the Dexterity modifier. Can be negative. Absent on older characters. |
| `initiative` | string, unchanged | The total, such as "+5". Written together with `initiativeBonus`. |

**Reading** uses the rule in [research.md R4](./research.md). Nothing is converted on load.

**Writing**:

| Event | `initiativeBonus` | `initiative` |
|---|---|---|
| Edit mode starts | current bonus | current total |
| Dexterity changes | kept | new modifier + bonus |
| Player types a number in initiative | number − Dexterity modifier | as typed |
| Player clears it, or types something else | 0 | as typed |
| Save | as set | the total, signed |
| Cancel | as before editing | as before editing |
| Level-up | kept, unless the AI's reply sets it | recalculated |

## Damage amount (worked out, not saved)

`parseDamage(text)` returns this, or `null`:

| Field | Meaning |
|---|---|
| `groups` | In order. Each has a `type` ("slashing", or empty) and its `terms`. |
| `terms` | Each is dice (`count`, `sides`) or a flat `amount`, with a sign. |
| `notes` | Texts from brackets, not rolled. |

- A type applies to the terms before it that have none: `1d8 + 4 slashing` is one slashing group.
- Terms after the last type join the last group.
- Limits: 1–100 dice per term, 2–1,000 sides, flat amounts up to 4 digits.

## Attack bonus (worked out, not saved)

| Kind | Fields | Example text |
|---|---|---|
| `hit` | `bonus` | `+7`, `7`, `+7 to hit` |
| `save` | `dc`, `abilities` (none, one or more) | `DC 13 DEX`, `DEX 13`, `DC 13`, `DC 15 STR or DEX` |
| `text` | `text` | `special`, empty |

## Bonus damage feature (worked out per attack)

| Field | Meaning |
|---|---|
| `name`, `label`, `condition`, `critOnly` | As today |
| `dice` | For features with one roll. Empty when the weapon's die can't be read. |
| `options` | For smites: `label`, `dice`, `slotKey` and `left` |

`slotKey` is "1" to "9" or "warlock", as in `usedSpellSlots`. Using an option moves that count up by one. An option with `left` of 0 can't be used.

## Roll problem (on screen only)

`name` (the attack or spell) and `text` (what couldn't be read). Set by a refused roll. Cleared by dismissing it or by the next successful roll. Never saved or shared.

## Roll result (shape unchanged)

For damage and healing, `rolls` holds every die in order, `modifier` is the sum of the flat amounts, and `total` is never below 0. Subtracted dice appear in the breakdown with their sign.
