# Data Model: Dropping to 0 HP and Status

## New fields on the character (saved)

All are optional, and absent on older characters. An empty value is removed.

| Field | Type | Rules |
|---|---|---|
| `deathSaves` | `{ successes: number; failures: number; outright?: true }` | Each count is a whole number from 0 to 3. Present only at 0 HP. Removed when both are 0 and `outright` isn't set. |
| `conditions` | `string[]` | Keys from the list below, each once, in the order switched on |
| `exhaustion` | `number` | Whole number from 1 to 6 |
| `inspiration` | `true` | Present only when the character has it |

**Condition keys**: `blinded`, `charmed`, `deafened`, `frightened`, `grappled`, `incapacitated`, `invisible`, `paralyzed`, `petrified`, `poisoned`, `prone`, `restrained`, `stunned`, `unconscious`.

**Loading** (`parseCharacter`): good values are kept as they are. Unknown or repeated conditions are left out, and any other damaged value is removed. The character still opens.

## Life state (worked out, never saved)

The first line that applies:

| Check | State |
|---|---|
| Current HP can't be read as a number, or is above 0 | `up` |
| `outright`, or 3 failures | `dead` |
| 3 successes | `stable` |
| Otherwise | `dying` |

A value below 0 counts as 0. HP is read the way the sheet reads it today, by its leading number.

### Transitions

| Event | From | To | Marks afterwards |
|---|---|---|---|
| Damage reaches 0 | up | dying | none |
| Left over ≥ maximum | up, dying, stable | dead | as before, plus `outright` |
| Damage | dying | dying or dead | +1 failure, +2 for a crit, at most 3 |
| Damage | stable | dying | 1 failure, 2 for a crit |
| Damage | dead | dead | as before |
| Death save 10–19 | dying | dying or stable | +1 success |
| Death save 2–9 | dying | dying or dead | +1 failure |
| Death save 1 | dying | dying or dead | +2 failures, at most 3 |
| Death save 20 | dying | up | none, and HP is 1 |
| Mark set by hand | dying | dying, stable or dead | as set |
| "Stable" | dying | stable | 3 successes, 0 failures |
| "Not stable" | stable | dying | none |
| "Not dead" | dead | dying | `outright` removed; if there are 3 failures, 2 are left |
| Anything that brings HP above 0 | any | up | none |
| Temporary HP | any | same | as before |

Reaching 3 successes always sets failures to 0.

## Undo entry (this sheet, until it closes)

| Field | Type | Rules |
|---|---|---|
| `label` | `string` | What is taken back, such as "50 damage" |
| `before`, `after` | the changed fields only | "Missing" is kept as a value |
| `joinKey` | `string`, optional | The newest entry with the same key is extended instead of adding one |

The list holds at most 10, newest first. Covered fields: `currentHitPoints`, `temporaryHitPoints`, `deathSaves`, `spentHitDice`, `usedSpellSlots`, `usedSorceryPoints`, `exhaustion`.

| Event | Effect on the list |
|---|---|
| A covered change that changes something | Entry added, or joined; the oldest beyond 10 is dropped |
| Undo | Newest entry removed |
| Save, with HP, maximum HP, temporary HP or classes changed | Emptied |
| Import, level-up, leaving the sheet, reload | Emptied |
| Cancel, any other Save, condition or Inspiration change | Unchanged |

## Other page state

- **Crit on damage**: on or off, used only at 0 HP. Off after each damage or healing.
- **Roll notice**: today's crit notice, renamed, which now also carries the outcome of a death save.
- **Status notice**: the latest message for screen readers that doesn't come from a roll.
