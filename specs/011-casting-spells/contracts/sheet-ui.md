# Contract: Casting UI

Everything here applies outside Edit mode.

## Open spell, in Actions and Spells

From top to bottom:

1. **Cast** button, named "Cast Bless".
2. The list of ways to cast, when open.
3. After a cast: "Cast with a 2nd-level slot", "Cast as a ritual", "Cast without a slot" or "Cast".
4. The rolls. When they aren't for the spell's own level, a caption says so, such as "Rolls for 5th level".
5. Notes, and then the details as today. The save shows as "DEX save, DC 15", or "Save DC 15".

Rolls can be used without casting. The Crit switch shows when there is an attack roll, as today.

## Ways to cast

A group named "Cast Bless with". It opens under the Cast button and moves the focus to its first choice.

| Choice | Text |
|---|---|
| Ordinary slot | "1st level, 3 of 4 left" |
| Pact slot | "Pact slot, 3rd level, 2 of 2 left" |
| Ritual | "As a ritual, 10 minutes longer" |
| No slot | "No slot" |
| Concentration cantrip | "Cast" |
| Back out | "Cancel" |

- Ordinary slots come first, lowest first. Only slots that fit and are left are listed.
- When none fit, the reason is shown above "No slot".
- While concentrating, a concentration spell shows "This ends Bless." at the top, also when Bless itself is cast again.
- Choosing casts at once and closes the list. Cancel, Escape and a tap outside change nothing.

A cantrip that doesn't need this list is cast with the first tap.

## Status bar, row 1

Shown at 0 HP as in phase 3, or while concentrating:

| Part | Shows | Accessible name |
|---|---|---|
| Name | "Concentrating: Bless", at most two lines, with its own icon | "Concentrating on Bless, 2nd level. Save DC 15 due, 1 more after it. Change" |
| Save, when one is due | "Save DC 15" | "Roll concentration save, DC 15" |
| End, while a condition ends it | "Stunned ends it" under the name, and "End" | "End concentration on Bless" |

**Panel**, opened by the name: the spell and its level, each save that is due, "Passed" and "Failed" for the oldest, and "End concentration". It opens where the Death saves panel does.

## Slots and points

- "3 of 4 left", and for Pact Magic "1 of 2 left (3rd level)".
- Filled markers are available and outlined ones are spent.
- Buttons read "Use" and "Restore". Accessible names stay as today. "Use" is off at 0 left and "Restore" at all left.

## Long rest confirmation

Today's text, plus "It also ends concentration on Bless." while concentrating.

## Messages

Read once each:

- "Cast Bless with a 1st-level slot. Concentrating on Bless"
- "Concentration save, DC 15"
- "Concentration on Bless ended"
- "Undone: casting Bless"

A rolled save adds "Kept Bless" or "Lost Bless" to the roll's own message, and nothing else is read.

## Size

- No overflow at 320–1440 pixels, and touch targets are at least 44×44.
- At 375×667, row 1 and a due save are fully visible in every section without scrolling, and the six saves in Stats stay in view with two conditions on.
