# Data Model: Mobile-Friendly UI

`CharacterData` and the roll types are unchanged. Everything here is on the player's device.

## Stored character

`localStorage` key: `dnd-creator:last-character`

| Field | Type | Rules |
|---|---|---|
| `version` | `1` | Any other value counts as unreadable. |
| `savedAt` | ISO 8601 string | When it was written. For support only; not shown. |
| `character` | `CharacterData` | Must pass `parseCharacter`. |

**`parseCharacter` rules** (shared by restore and both imports):

- It must be an object with a non-empty `characterName`; otherwise it is rejected.
- The old single-class format is converted with `migrateCharacterData`.
- Missing or wrongly typed `attacks`, `cantrips`, `spells`, `features` become `[]`. Missing `skills`, `savingThrows` become `{}`, and missing `equipment` becomes `""`. Entries in those lists that aren't objects are dropped, and ones without a name get an empty one.
- All other fields pass through untouched, so nothing in an imported file is lost.

## Last view

`localStorage` key: `dnd-creator:last-view`. Value: `sheet` or `generator`.

It decides what a reload opens. It is separate from the character so that going back to the generator in one tab can't overwrite a newer character from another. A missing value counts as `generator`.

## Section

| Value | Bottom bar | Also a tab on tablet and desktop |
|---|---|---|
| `stats` | Stats | no (always visible there) |
| `actions` | Actions | yes |
| `spells` | Spells | yes |
| `rolls` | Rolls | no (always visible there) |
| `inventory` | More | yes |
| `features` | More | yes |
| `background` | More | yes |

- The sheet opens on `stats` with the `actions` tab.
- Choosing a section that is also a tab sets both. Choosing `stats` or `rolls` leaves the tab alone.
- Choosing a tab sets both.

The section isn't stored, so a reload opens on `stats`.

## Sheet state

| State | Type | Notes |
|---|---|---|
| `character` | `CharacterData` | What is on screen, including unsaved edits. |
| `snapshot` | `CharacterData \| null` | Set only while editing. |
| `committed` | derived | `snapshot ?? character`. This is what is stored and what the generator page reopens. |
| `latestRoll` | `RollResult \| null` | Set by each local roll; cleared by dismissing or after 6 seconds. |

### Transitions

| Event | `character` | `snapshot` |
|---|---|---|
| Press Edit | unchanged | copy of `character` |
| Edit a field | changed | unchanged |
| Change made in play, not editing | changed | `null` |
| Change made in play, while editing | changed | same change applied |
| Save | unchanged | `null` |
| Cancel | becomes `snapshot` | `null` |
| Import on the sheet | becomes the imported character | `null` (import is available only when not editing) |

## Changes made in play

Pure functions from one character to the next, with the same rules as today:

| Function | Rule |
|---|---|
| `applyDamage(c, n)` | Temporary HP absorbs first; current HP stops at 0. |
| `applyHealing(c, n)` | Current HP stops at the maximum. |
| `setTempHp(c, n)` | Whole number, 0 or more. |
| `longRest(c)` | HP to maximum; temporary HP, spent hit dice, used slots and used sorcery points cleared. |
| `spendHitDie(c, sides, healed)` | Counts one die as spent and heals up to the maximum. The roll happens outside. |
| `changeSpellSlot(c, key, delta)`, `changeSorceryPoints(c, delta)` | Stay between 0 and the character's total. |

An amount that is blank, zero or negative changes nothing.
