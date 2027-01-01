# Contract: Play Rules

Pure functions. Each takes a character and returns the next one, or the same object when nothing changes.

## `app/utils/lifeState.ts`

| Function | Does |
|---|---|
| `lifeState(c)` | `'up' \| 'dying' \| 'stable' \| 'dead'` |
| `settleLifeState(c)` | Removes `deathSaves` when HP is above 0 |
| `applyDeathSave(c, die)` | Applies a d20 result. Does nothing unless dying |
| `setDeathSaves(c, successes, failures)` | Sets marks by hand |
| `setStable(c, stable)`, `reviveToDying(c)` | "Stable", "Not stable" and "Not dead" |

## `app/utils/playChanges.ts`

`applyDamage(c, amount, crit?)`, with a maximum of 30:

| HP | Temp | Before | Damage | Result |
|---|---|---|---|---|
| 10 | 0 | up | 9 | 1 HP, up |
| 10 | 0 | up | 39 | 0 HP, dying, no marks |
| 10 | 0 | up | 40 | dead, outright |
| 10 | 5 | up | 44 | dying, no marks |
| 10 | 5 | up | 45 | dead, outright |
| 0 | 0 | 1 success, 0 failures | 5 | 1 success, 1 failure |
| 0 | 0 | 0 failures | 5, crit | 2 failures |
| 0 | 0 | 2 failures | 5, crit | 3 failures, dead |
| 0 | 8 | 0 failures | 5 | 1 failure, 3 temporary HP left |
| 0 | 0 | stable | 5 | 0 successes, 1 failure |
| 0 | 0 | any but dead | 30 | dead, outright |
| 0 | 0 | dead | 5 | no change |
| 0, maximum not readable | 0 | 0 failures | 500 | 1 failure |

- HP and temporary HP always come out as they do today.
- `applyHealing`, `spendHitDie` and `longRest` end by settling the life state. Healing a dead character brings them back.
- `longRest` also lowers exhaustion by one. It leaves conditions and Inspiration alone.
- New: `toggleCondition(c, key)`, `setExhaustion(c, level)` (kept within 0–6) and `toggleInspiration(c)`.

## `app/utils/undo.ts`

| Function | Does |
|---|---|
| `recordChange(list, label, before, after, joinKey?)` | The list with the change added, joined, or unchanged when nothing changed |
| `undoChange(c, entry)` | The character with the entry's old values put back |
| `editsBreakUndo(before, after)` | Whether saved edits touched HP or classes |

For every covered change, `undoChange(change(c), entry)` deep-equals `c`.

## `app/utils/conditions.ts`

- `CONDITIONS`: 14 entries of `{ key, name, reminder }`. Each reminder is at most 160 characters.
- `exhaustionReminder(level)`: for 1–5, "−2 × level to d20 tests and −5 × level feet of speed", worked out. For 6, it says the character dies.

| Level | Text contains |
|---|---|
| 1 | −2, −5 feet |
| 2 | −4, −10 feet |
| 5 | −10, −25 feet |
| 6 | dies |

## `app/utils/diceRoller.ts`

`rollDeathSave(mode?)`: type `saving-throw`, name `Death Save`, modifier 0. A 15 reads `15 + 0 = 15`, and a 20 reads `20 + 0 = 20 (natural 20)`. `/api/rolls` and the Owlbear extension don't change.

## Undo descriptions

| Change | Text |
|---|---|
| Damage, healing | "50 damage", "50 crit damage", "8 healing" |
| Temporary HP | "temporary HP" |
| Death save, rolled or by hand | "death save" |
| Stable, Not stable, Not dead | "stable", "not stable", "not dead" |
| Spell slot | "1st-level slot", "pact slot" |
| Smite | "Divine Smite slot", with the feature's name |
| Sorcery point, hit die, rest | "sorcery point", "hit die (d10)", "long rest" |
