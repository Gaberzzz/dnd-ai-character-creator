# Contract: Status UI

Everything here applies outside Edit mode. In Edit mode the status bar is hidden and the sheet looks as it does today.

## Status bar

- Pinned between the vitals strip and the advantage bar, in every section. On desktop it is at the top of the page, under the HP box, with its second row beside the advantage bar.
- A group named "Status".

### Row 1, only at 0 HP

| State | Text | Button |
|---|---|---|
| Dying | "Unconscious, dying", with "Saved 1/3" and "Failed 2/3" and dots | "Death save" |
| Stable | "Unconscious, stable" | none |
| Dead | "Dead", or "Dead: the damage left over reached the HP maximum" | none |

- Each state has its own words and icon. Color only adds to them.
- The text is a button, for example "Unconscious, dying, 1 success, 2 failures. Change". It opens the **Death saves** panel.

### Death saves panel

| State | Controls |
|---|---|
| Dying | "1 success" to "3 successes" and "1 failure" to "3 failures", and "Stable" |
| Stable | "Not stable" |
| Dead | "Not dead" |

Tapping a mark sets the count to it. Tapping the last mark that is on removes it.

### Row 2, always

| Control | Accessible name | Shows |
|---|---|---|
| Inspiration | "Inspiration", with the switch role | Outlined star when off. Filled star and filled background when on |
| Conditions | "Conditions: Exhaustion 2, Poisoned. Change", or "Conditions: none. Change" | "Conditions" when none. Otherwise exhaustion first, then names in the order switched on: at most two, then "+3 more" |
| Undo | "Undo 50 damage" | "Undo" and the description under it. Not there when there is nothing to undo |

The accessible name of Conditions always lists all of them.

### Conditions panel

- Opens under the pinned bars, or on phones just above the bottom bar, where there is more room. The Death saves panel does the same. Both are at most half the screen high and scroll inside.
- First Exhaustion: "Less exhaustion" and "More exhaustion" buttons, the level, and its total effect. The buttons stop at 0 and 6.
- Then one row per condition: a switch with its name, and its reminder. Those active when the panel opened come first.
- Stays open while switching several. Closes with Close, Escape or a tap outside.

## Hit points

- At 0 HP, a "Crit" switch named "Damage is a crit" shows beside Damage, in the phone panel and in the desktop HP box.
- The rest of both is as today, including that the phone panel closes after Damage or Heal.

## Long rest confirmation

Today's text, plus "It also lowers exhaustion by one level." when there is any, and "It ends the dying state and clears death saves." at 0 HP.

## Roll results

After a death save, the pop-up and the desktop announcement add one of:

- "Success: 2 of 3", "Failure: 1 of 3", "Two failures: 2 of 3"
- "Third success: stable", "Third failure: dead"
- "Back up with 1 HP"

On desktop, sighted players see the outcome in row 1.

## Announcements

Read once each: "Dying", "Dead", "Dying: 2 of 3 failures", "Stable", "No longer dying" (or stable, or dead), "Poisoned on", "Exhaustion 2", "Inspiration off", "Undone: 50 damage".

## Size

- No overflow at 320–1440 pixels. Touch targets are at least 44×44.
- At 375×667: with a hit just taken, row 1 is fully visible in every section without scrolling. In Stats, all six saves are also visible while dying with two conditions.
