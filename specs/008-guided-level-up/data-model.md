# Data Model: Guided Level-Up Decisions

## Changes to the character

| Field | Type | Rule |
|---|---|---|
| `rulesEdition` | `'2024' \| '2014'`, optional | Missing means 2024. Any other value is removed on load. |
| `classes[].hitDie` | 4, 6, 8, 10 or 12, optional | Only for classes not in `CLASS_HIT_DICE`. Any other value is removed on load. |

## LevelUpChoices

Made in the form, held in memory, and sent with each level-up request.

| Field | Type | Notes |
|---|---|---|
| `edition` | `'2024' \| '2014'` | |
| `target` | `{ index }` or `{ newClass: name }` | An index into `classes`, or a class to add |
| `hitDice` | map of class name to die | Required for each unrecognized class |
| `requirementsWaived` | boolean | "My DM allows this" |
| `hp` | `{ method: 'average' }` or `{ method: 'roll', roll }` | |
| `hpBonus` | number or null | Null means worked out by the app |
| `advancement` | `Advancement` or null | Null when the level grants none |
| `houseRules` | boolean | Starts false |
| `dmBonus` | `{ asi }`, `{ feat }` or null | Only used with `houseRules` |
| `fixes` | map of field to number | Values for unreadable scores or maximum hit points |
| `notes` | string, up to 2,000 characters | |

- **Advancement**: `{ kind: 'asi', asi }`, `{ kind: 'feat', feat }` or `{ kind: 'both', asi, feat }`.
- **Asi**: `{ ability: 1 or 2 }`. The points add up to 2.
- **FeatChoice**: `{ name, increase, epicBoon }`. A null `name` means "suggest some". `increase` is null or `{ ability, amount: 1 or 2 }`.

## Answer

`{ kind, question, answer: string[], increase? }`, with `kind` one of `subclass`, `feat`, `spells` or `other`. Only `spells` may hold more than one answer. `increase` is used only by `feat`.

## Validation (`validateChoices`)

Returns a list of problems, each with the form field it belongs to. The form shows them, and the server rejects the request if there are any.

1. The total level is below 20.
2. The target exists, or the new class has a name the character doesn't already have.
3. Every unrecognized class has a hit die.
4. Unmet multiclass requirements are waived. This applies only when adding a class.
5. A roll is a whole number from 1 to the hit die.
6. `advancement` is present exactly when the level grants one.
7. `both` and `dmBonus` need `houseRules`. The form clears them when the switch goes off.
8. An ASI totals 2 points, on one or two abilities, and takes no score above 20.
9. A feat's increase takes no score above 20, or 30 for an Epic Boon. An Epic Boon needs 2024 and class level 19.
10. Every unreadable ability score or maximum hit points has a value in `fixes`.

Increases are checked in the order they are applied: ASI, feat, DM bonus, then level 20 increases.

## Applying a level-up

1. **`resolveChoices(choices, answers)`**: puts each feat answer into the first feat still open, and returns the subclass answer and whatever is still open. A subclass answer counts only if the class has none. Any other feat or subclass answer is treated as `other`.
2. **`applyChoices(character, resolved)`**: applies fixes, class level, subclass, ability scores, level 20 increases, hit points, hit dice and edition.
3. **AI reply**: `applyLevelUp` merges the remaining changes. Each chosen feat that the AI didn't describe is added by name.
4. **Hit point bonus**: worked out again from the merged features if `hpBonus` is null.
5. `deriveStats`, then `enrichSpells` for added spells.

**Hit points**: with `mod` the CON modifier, `die` the average or roll, and `earlier` the total level before:

`gain = max(1, die + newMod) + (newMod − oldMod) × earlier + bonus`

The maximum and current hit points both rise by `gain`. If current hit points are unreadable, they become the new maximum.

Example: Fighter 5 → 6, average, CON 15 → 16 gives `max(1, 6 + 3) + (3 − 2) × 5 + 0 = 14`.

## States of a level-up

| State | Leaves when |
|---|---|
| `form` | Submitted with no problems → `loading` |
| `loading` | Question → `question`; finished → `review`; failed → `form`, or `question` if one was being answered, with the error shown |
| `question` | Answered → `loading`; Back → `form`, clearing answers |
| `review` | Apply → saved, sheet opens; Back → `form`, clearing answers |

Cancel is possible in every state. It stops any request, discards everything and reopens the sheet. A reload does the same, and opens the generator page as today.

## CharacterChange (review)

`{ group, label, before?, after? }`. Only `after` means added, and only `before` means removed. Groups: Class and level, Hit points, Ability scores, Features and feats, Spells, Attacks, Skills and saves, Play style, Other.
