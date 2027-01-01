# Research: Dropping to 0 HP and Status

Based on the code after phase 2, and on a mock-up measured in the running app on 2026-12-31. All 671 unit tests pass before the change.

## R1. Working out the life state

**Decision**: Save only the marks. `lifeState(character)` works out `up`, `dying`, `stable` or `dead` from current HP and the marks.

**Rationale**: HP changes in many places: damage, healing, hit dice, rests, Edit mode, imports and level-ups. A saved state could disagree with HP. With HP read first, a character above 0 HP is never shown as dying.

**Alternatives considered**: saving the state as its own field (can contradict HP); keeping it in the page only (lost on reload).

## R2. What is saved

**Decision**: Four optional fields on `CharacterData`: `deathSaves`, `conditions`, `exhaustion` and `inspiration`. An empty value is removed, not saved as zero, false or an empty list. Details are in [data-model.md](./data-model.md).

**Rationale**: The store, JSON export and import, and level-up already carry the whole character, so they need no new code to keep these. Removing empty values leaves older characters exactly as they were. `parseCharacter` drops damaged values, as it does for `playStyle`. The PDF mapping names its fields one by one, so both PDFs stay the same.

**Level-up**: `applyLevelUp` copies the character and lets the AI set only listed fields, so it can't change these. It can raise current HP from 0, so it must also clear the death saves then.

## R3. One function that clears death saves

**Decision**: `settleLifeState(character)` removes `deathSaves` when current HP is above 0. It runs at the end of every play change that can raise HP, on Save, in `parseCharacter` and in `applyLevelUp`.

**Rationale**: Old marks left on a healthy character would come back the next time they drop. Damage that takes HP to 0 also always starts from no marks.

## R4. Damage at and past 0

**Decision**: `applyDamage(c, amount, crit = false)` keeps today's arithmetic and then adds the consequence. Left over = amount − absorbed by temporary HP − current HP.

| Before | Result |
|---|---|
| Above 0 HP, reaches 0, left over < maximum | Dying, no marks |
| Left over ≥ maximum, from any state except dead | Dead, marked as outright |
| Dying | One failure, or two from a crit |
| Stable | Dying, with only this damage's failures |
| Dead | No new marks |

Outright death is skipped when the HP maximum or the current HP can't be read, or the maximum isn't above 0.

**Rationale**: It extends the existing pure function, so one change still applies to the character and to the copy kept while editing.

## R5. The death save roll

**Decision**: `rollDeathSave(mode)` in `diceRoller.ts` uses the shared `rollD20`, with type `saving-throw`, name "Death Save" and modifier 0. The hook passes the die that counted to the pure `applyDeathSave(c, die)`. The outcome goes into the line that now says "Crit on for…", which is renamed from `critNotice` to `rollNotice`.

**Rationale**: Advantage, its reset, the natural 20 and 1 badges, history, sharing and announcements all come from phase 2. Other players and Owlbear get a roll in the format they know, so neither changes. Phase 2's rule that the badge itself never claims success stays true, because the outcome is a separate line.

## R6. Undo

**Decision**: A list of up to 10 entries in the hook's state. Each has a description and the old and new values of only the fields that changed, out of: current HP, temporary HP, death saves, hit dice, spell slots, sorcery points and exhaustion. Pure functions in a new `app/utils/undo.ts` record and undo.

- Recording happens in `applyPlayChange`, when it is given a description. Conditions, Inspiration and exhaustion set by hand give none.
- It compares the character without unsaved edits before and after. If nothing changed, there is no entry. Missing, empty and zero count as the same, so a rest that changes nothing adds none.
- Undo puts the old values back, including "missing". Exhaustion is put back only if it still has the value the change gave it.
- Saving edits empties the list if they changed current, temporary or maximum HP, or a class's name, subclass or level. So does importing.

**Rationale**: Undoing newest first makes the old values exact, and no reverse rules are needed. Restoring only changed fields leaves edits and conditions alone, as FR-015 and FR-019 ask.

**Alternatives considered**:
- *Copies of the whole character*: would undo edits and condition changes made since.
- *Reverse operations* (heal what was damaged): wrong whenever a limit was reached, as with HP stopping at 0.

## R7. Typing temporary HP

**Decision**: Today every key press saves. Keep that, but join consecutive temporary HP changes into one undo entry until the field gets focus again. If the value ends where it started, the entry goes away.

**Rationale**: Typing "12" saves 1 and then 12. Saving only when the field loses focus was rejected, because on a phone closing the panel removes the field first, and the value could be lost.

## R8. Where status goes

**Decision**: One `StatusBar`, pinned between the vitals strip and the advantage bar at every width, hidden in Edit mode. It has two rows:

1. At 0 HP only: the state and counts, and the "Death save" button.
2. Always: Inspiration, conditions, and Undo when there is something to undo.

Tapping the state opens a panel for changes by hand. Tapping the conditions opens the list. From 1280 pixels up, the second row sits beside the advantage bar.

**Rationale**: It keeps everything in view in every section, and every change is at most two taps. A row that is always there doesn't move the page when a condition is added. On desktop it is directly under the HP box. In the mock-up:

| Screen | Row 2 alone adds | Both rows add |
|---|---|---|
| 375×667 | 53 px | 107 px |
| 360×640 | 53 px | 127 px, with three long names |
| 320×568 | 53 px | 146 px, with three long names |

At 375×667 with both rows, all six saves still end at about 513 pixels, above the bottom bar at 610. Names are therefore limited to two, then "+3 more", so that the row stays at two lines on phones. The list shows them all.

**Alternatives considered**: inside the vitals strip (no room at 320 pixels); inside the HP panel (state and undo would be hidden, and conditions would take three taps); a row only when needed (the page jumps under the finger).

**Found while building**: on a small phone that isn't scrolled, a panel under the bars would run behind the bottom bar, so on phones both panels sit above it.

**Consequence**: "Jump to spell level" can't use a fixed scroll margin, because the pinned area's height depends on the state and the font. It measures the pinned area when tapped.

## R9. Conditions list

**Decision**: `app/utils/conditions.ts` holds the 14 conditions, each with a key, a name and a reminder in our own words, following the 2024 rules, plus the exhaustion text for a level. The list shows every reminder at once, with a switch beside each name. Exhaustion is first, with − and + buttons. Active conditions come next, in an order that is fixed while the list is open.

**Rationale**: Showing the text avoids an extra tap to read it. Fixing the order stops rows from moving under a finger.

**Writing the reminders**: in our own words. They were checked against the 2024 rules glossary on D&D Beyond, because the SRD 5.2 pages that could be read have no list of conditions.

## R10. Marking damage as a crit

**Decision**: A "Crit" switch beside the Damage button, in the phone panel and the desktop HP box, only at 0 HP. It goes off after each damage or healing.

**Rationale**: A crit matters to the sheet only then. Above 0 HP the player already enters the doubled damage.

## R11. Announcements

**Decision**: A hidden status region in the sheet, at every width, for changes that aren't rolls, such as "Dying", "Poisoned on" and "Undone: 50 damage". A death save's outcome is read with its roll only.

**Rationale**: One message per action. Each message gets a new key, so the same text twice is read twice.
