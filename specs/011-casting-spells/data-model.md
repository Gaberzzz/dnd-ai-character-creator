# Data Model: Casting Spells

## New field on the character (saved)

Optional, and absent when the character isn't concentrating.

`concentratingOn`:

| Part | Type | Rules |
|---|---|---|
| `spell` | `string` | Not empty. The name when cast; later renames don't change it |
| `level` | `number`, optional | Whole number from 1 to 9. Absent for a cantrip, or when the level isn't known |
| `saves` | `number[]`, optional | Damage of each hit that still needs a save, oldest first. Whole numbers above 0. Absent when empty |

**Invariant**: present only while `lifeState` is `up`.

**Loading** (`parseCharacter`): kept as it is when every part is valid. Otherwise the whole field is removed and the character still opens.

`usedSpellSlots` and `usedSorceryPoints` keep their meaning: how many are **used**. Spells get no new fields.

### Transitions

| Event | Result |
|---|---|
| Cast a concentration spell while up, in any way | Replaced by the new spell and level, with no saves |
| Cast another spell | Unchanged |
| Damage above 0, still above 0 HP | The amount is added to `saves`, before temporary HP is taken off |
| Anything that leaves the character at 0 HP | Removed |
| Save rolled, or marked as passed | The first of `saves` is removed |
| Save failed, rolled or by hand | Removed, with all its saves |
| Ended by hand, long rest | Removed |
| Healing, temporary HP, conditions, level-up above 0 HP | Unchanged |
| Undo | As before the undone change |

**DC** = `min(30, max(10, floor(damage / 2)))`

## How a spell is cast (not saved)

| Kind | Slot spent | Level of the rolls |
|---|---|---|
| `slot`, with a key `"1"`–`"9"` or `"warlock"` | one of that key | the slot's level; for `"warlock"`, the pact level |
| `ritual`, only if the spell is one | none | the spell's own |
| `free` ("No slot") | none | the spell's own |
| `cantrip` | none | none: the character's total level counts |

## Growth (worked out from text)

| Field | Type | Meaning |
|---|---|---|
| `dice` or `amount` | count and sides, or a number | added at each step |
| `per` | `1` or `2` | slot levels for each step |
| `type` | damage type, optional | the part of the damage that grows |

## Spell rolls (worked out)

| Field | Type | Present when |
|---|---|---|
| `attack` | bonus text | the spell has an attack roll |
| `save` | `{ ability?, dc? }` | the spell asks for a save |
| `damage`, `altDamage` | text for `rollDamage` | damage is known |
| `healing` | text, with the modifier included | the amount is known to be healing |
| `notes` | list of texts | a number may not be complete, and why |

## Undo

`concentratingOn` joins the covered fields of phase 3. Everything else about the list stays, including what empties it.

## Other page state

- **Last cast**: list, position and level of the spell cast last. Forgotten on undo, long rest, import and when editing starts.
- **Open picker**: which spell's list of slots is open, if any.
