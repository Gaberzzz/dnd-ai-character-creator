# Feature Specification: Dropping to 0 HP and Status

**Feature Branch**: `claude/speckit-specify-phase-3-0614d3`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "phase 3" (phase 3 of `docs/play-experience-roadmap.md`: the sheet shows the character's state at a glance, including when they're dying, and a mistake is easy to take back)

## Current Experience

From the play review behind the roadmap, and from reading the code after phase 2 was merged (2026-12-31):

- **At 0 HP the sheet shows "0" and nothing else.** Death saves are kept on paper or in the player's head.
- **Damage past 0 is dropped.** The sheet doesn't say when a hit is big enough to kill outright, and damage taken at 0 HP does nothing.
- **Conditions, exhaustion and Inspiration have nowhere to go.**
- **Mistakes are fixed by hand.** If temporary HP took part of a mistyped hit, the player has to work out both numbers again. A long rest asks for confirmation but can't be taken back.

## Clarifications

### Session 2026-12-31

- Q: Which edition's exhaustion reminder should the sheet show? → A: 2024. Each level gives −2 to d20 tests and −5 feet of speed, and level 6 is death.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Go down and roll death saves (Priority: P1)

A hit takes the character to 0 HP. The sheet says at once that they are unconscious and dying. On their turn, the player rolls a death save with one tap, and the sheet counts it.

**Why this priority**: It is the tensest moment of the game, and today the sheet gives no help with it.

**Independent Test**: Take a character to 0 HP on a phone. Force death saves of 1, 9, 10 and 20 and check the counts, the outcome and the HP after each.

**Acceptance Scenarios**:

1. **Given** a character with 8 HP, a maximum of 40 and no temporary HP, **When** 12 damage is applied, **Then** HP is 0, and the sheet says they are unconscious and dying and offers a death save, without scrolling on a phone.
2. **Given** a dying character, **When** a death save shows 10 or more, other than 20, **Then** one success is added.
3. **Given** a dying character, **When** a death save shows 2 to 9, **Then** one failure is added.
4. **Given** a dying character, **When** a death save shows a natural 1, **Then** two failures are added.
5. **Given** a dying character with two failures, **When** a death save shows a natural 20, **Then** they have 1 HP, are no longer dying, and all death saves are cleared.
6. **Given** two successes, **When** a third is added, **Then** the sheet says the character is stable but still unconscious at 0 HP, and stops offering death saves.
7. **Given** two failures, **When** another is added, **Then** the sheet says the character is dead and stops offering death saves.
8. **Given** advantage is chosen, **When** the player rolls a death save, **Then** it follows the advantage setting like any other d20 roll, and the die that counted decides the outcome.
9. **Given** one success and two failures, **When** the page is reloaded, **Then** the same state and counts are shown.

---

### User Story 2 - Take damage or healing while down (Priority: P1)

An enemy hits the fallen character, or an ally heals them. The player enters the amount as usual, and the sheet works out what it means.

**Why this priority**: It completes the dying state. Without it, the counts are wrong as soon as anything else happens.

**Independent Test**: At 0 HP, apply damage, crit damage and healing, and compare the result with the rules. From above 0 HP, apply hits just below and exactly at the amount that kills outright.

**Acceptance Scenarios**:

1. **Given** a dying character with no failures, **When** 5 damage is applied, **Then** one failure is added.
2. **Given** the same character, **When** 5 damage is applied and marked as a crit, **Then** two failures are added.
3. **Given** a character with 10 HP, a maximum of 30 and no temporary HP, **When** 40 damage is applied, **Then** the 30 left over equals the maximum, and the sheet says they died outright.
4. **Given** the same character, **When** 39 damage is applied, **Then** they are dying, with no failures.
5. **Given** the same character with 5 temporary HP, **When** 44 damage is applied, **Then** 29 is left over, and they are dying.
6. **Given** a dying character with a maximum of 30, **When** 30 damage is applied, **Then** they die outright, whatever their counts were.
7. **Given** two successes and two failures, **When** 1 HP of healing is applied, **Then** HP is 1, the character is no longer dying, and all death saves are cleared.
8. **Given** a stable character, **When** they take damage, **Then** they are dying again, and only the failure or failures from that damage are marked.

---

### User Story 3 - Undo a mistake (Priority: P1)

The player types 50 instead of 5. One tap puts everything back as it was.

**Why this priority**: Typing mistakes happen every session. With death saves tracked, a wrong number can now also kill a character on the sheet.

**Independent Test**: Make one change of each kind that undo covers, undo it, and compare the character with how it was before.

**Acceptance Scenarios**:

1. **Given** 45 HP and 10 temporary HP, **When** the player applies 50 damage and undoes it, **Then** they have 45 HP and 10 temporary HP.
2. **Given** a hit that took the character to 0 HP or killed them, **When** it is undone, **Then** their HP and state are as they were before it.
3. **Given** a 2nd-level smite, **When** the player undoes it, **Then** the slot is back, and the roll stays in the roll history.
4. **Given** a hit die that was spent to heal, **When** it is undone, **Then** the die is back and the healing is gone.
5. **Given** a long rest taken by mistake, **When** it is undone, **Then** HP, temporary HP, hit dice, spell slots, sorcery points, death saves and exhaustion are as they were.
6. **Given** three changes, **When** the player undoes three times, **Then** they are taken back one by one, newest first.
7. **Given** 12 changes, **When** the player keeps undoing, **Then** the last 10 are taken back, and then undo is no longer offered.
8. **Given** any change that can be undone, **When** the player looks at undo, **Then** it says what it will take back, such as "50 damage".
9. **Given** a change, **When** the page is reloaded, **Then** the change is kept and can no longer be undone.

---

### User Story 4 - Track conditions and exhaustion (Priority: P2)

The character is poisoned. The player switches Poisoned on, sees it beside HP from then on, and can read what it does without opening a rulebook.

**Why this priority**: Conditions come up in most fights and are easily forgotten, but players can note them elsewhere.

**Independent Test**: Switch on each condition, read its reminder, switch several on together, change exhaustion, reload, and take a long rest.

**Acceptance Scenarios**:

1. **Given** the sheet outside Edit mode, **When** the player switches Poisoned on, **Then** it shows beside HP by name, in every section of the sheet.
2. **Given** an active condition, **When** the player selects it, **Then** a short reminder of what it does is shown.
3. **Given** the list of conditions, **When** the player looks one up without switching it on, **Then** they can read its reminder there too.
4. **Given** Poisoned and Prone are on, **When** the player switches Prone off, **Then** only Poisoned is left.
5. **Given** exhaustion at level 2, **When** the player looks at it, **Then** it shows the level, −4 to d20 tests and −10 feet of speed.
6. **Given** exhaustion at level 3 and Poisoned on, **When** the player takes a long rest, **Then** exhaustion is at level 2 and Poisoned is still on.
7. **Given** Poisoned is on, **When** the player makes an attack roll, **Then** the roll is unaffected, because the sheet only reminds.
8. **Given** active conditions, **When** the page is reloaded, or the character is exported to JSON and imported, **Then** the same conditions and exhaustion level are active.

---

### User Story 5 - Track Inspiration (Priority: P3)

The DM gives Inspiration. The player switches it on beside HP, and off when they use it.

**Why this priority**: It is small and useful, but the easiest of these to remember without the app.

**Independent Test**: Switch Inspiration on, change section, reload, and switch it off.

**Acceptance Scenarios**:

1. **Given** no Inspiration, **When** the player switches it on, **Then** the sheet shows that they have it, beside HP, in every section.
2. **Given** Inspiration is on, **When** the page is reloaded or the player takes a long rest, **Then** it is still on.
3. **Given** Inspiration is on, **When** the player switches it off, **Then** no roll or advantage setting changes.

### Edge Cases

**Dying and death**

- **Dice rolled at the table, or a DM's ruling**: the player can add and remove successes and failures by hand, and can mark the character as stable. The outcome follows from the counts, as with a rolled save. If the DM rules that a hit didn't kill outright, the player can set the character back to dying.
- **More marks than needed** (a natural 1 with two failures): the count stops at three.
- **Damage that temporary HP fully absorbs at 0 HP**: it still counts as taking damage and adds a failure. Only what is left after temporary HP is compared with the maximum.
- **Temporary HP gained at 0 HP**: the character stays unconscious, and the death saves are kept.
- **Healing a dead character**, for example with Revivify: they come back with the HP healed, and the death saves are cleared.
- **Damage to a dead character**: they stay dead, and no marks are added.
- **Hit die spent or long rest taken at 0 HP**: both work as today. Once HP is above 0, the character isn't dying.
- **HP changed in Edit mode**: on Save, 0 HP means dying and more than 0 HP clears the death saves. Cancel changes nothing.
- **A character saved at 0 HP before this feature**: it opens as dying, with no successes or failures.
- **Current HP that is empty or can't be read as a number**: the sheet doesn't claim that the character is dying.
- **HP maximum that is 0, empty or can't be read**: a hit never kills outright. The player can mark the failures by hand.

**Undo**

- **A change that did nothing**, such as healing at full HP: there is nothing to undo.
- **Typing temporary HP**: entering "12" is one change, not two.
- **Conditions or Inspiration switched after a change**: undoing that change leaves them alone. They are taken back by switching them again.
- **Exhaustion set by hand after a long rest**: undoing the rest keeps the level set by hand.
- **Edit mode**: undo isn't offered while editing. If saved edits change current, temporary or maximum HP or class levels, earlier changes can no longer be undone. After any other edit they can, and the edits are kept.
- **Importing a character, leveling up, or leaving the sheet and coming back**: earlier changes can no longer be undone.

**Conditions**

- **Unconscious at 0 HP**: it is part of the dying and stable states, so the player doesn't switch it on. Switching the Unconscious condition on, for example for a Sleep spell, doesn't start death saves, and healing doesn't switch it off.
- **Many conditions at once** on a narrow phone: HP, AC and initiative stay visible, nothing overflows, and every active condition can still be found beside HP.
- **Exhaustion at level 6**: the reminder says that the character dies. The sheet doesn't change HP or the death saves.
- **Exhaustion below 0 or above 6**: it can't be set.
- **Unknown conditions or impossible counts in an imported file**: they are ignored, and the rest of the character loads.

## Requirements *(mandatory)*

### Functional Requirements

**Dying, stable and dead**

- **FR-001**: At 0 HP the sheet MUST show that the character is unconscious and whether they are dying, stable or dead, beside HP and in every section, outside Edit mode.
- **FR-002**: While the character is dying, the sheet MUST show the successes and failures so far and offer a death save that takes one tap. It MUST NOT offer one when they are stable, dead or above 0 HP.
- **FR-003**: A death save MUST roll a d20 without modifiers, follow the advantage setting, and appear in the pop-up, roll history and shared rolls like other d20 rolls.
- **FR-004**: The die that counted MUST decide the outcome: 10 to 19 adds a success, 2 to 9 adds a failure, 1 adds two failures, and 20 brings the character back with 1 HP.
- **FR-005**: Three successes MUST make the character stable and clear both counts. Three failures MUST make them dead.
- **FR-006**: Players MUST be able to add and remove successes and failures, and mark the character as stable, by hand. They MUST also be able to set a dead character back to dying, including after dying outright.
- **FR-007**: Going from above 0 HP to 0 HP MUST start with no successes or failures.

**Damage and healing**

- **FR-008**: Damage that isn't a crit MUST add one failure to a dying or stable character, and crit damage MUST add two. The choice to mark damage as a crit MUST be offered at 0 HP, and MUST go back to off after each use.
- **FR-009**: Damage to a stable character MUST make them dying again, with only that damage's failures.
- **FR-010**: The character MUST die outright when the damage left after temporary HP and current HP are used up is at least the HP maximum, including when they were already at 0 HP. The sheet MUST say that this is why.
- **FR-011**: Any change that brings HP above 0 MUST end the dying, stable or dead state and clear all death saves.
- **FR-012**: Temporary HP MUST NOT end the dying state or change the death saves.
- **FR-013**: Above 0 HP, damage, healing and temporary HP MUST change the numbers exactly as they do today.

**Undo**

- **FR-014**: Players MUST be able to undo damage, healing, temporary HP, death saves (rolled or by hand), spell slots (including smites), sorcery points, hit dice and long rests.
- **FR-015**: One undo MUST restore everything that the change affected, and nothing else.
- **FR-016**: Undo MUST cover the last 10 changes since the sheet was opened, newest first, and MUST say what it will take back.
- **FR-017**: Undo MUST be offered beside HP, in every section, outside Edit mode, and MUST NOT be offered when there is nothing to undo.
- **FR-018**: Undo MUST NOT remove rolls from the roll history or from shared rolls.
- **FR-019**: Undo MUST NOT take back or overwrite edits saved in Edit mode.

**Conditions and exhaustion**

- **FR-020**: Players MUST be able to switch each of these on and off: Blinded, Charmed, Deafened, Frightened, Grappled, Incapacitated, Invisible, Paralyzed, Petrified, Poisoned, Prone, Restrained, Stunned and Unconscious.
- **FR-021**: Players MUST be able to set exhaustion from 0 to 6.
- **FR-022**: Active conditions, and exhaustion with its level, MUST show by name beside HP in every section.
- **FR-023**: Each condition MUST have a short reminder of its effects, readable whether or not it is on. Exhaustion MUST show its total effect at the current level by the 2024 rules.
- **FR-024**: Conditions and exhaustion MUST NOT change any roll, speed, HP or advantage setting.
- **FR-025**: A long rest MUST lower exhaustion by one level and leave all other conditions on.

**Inspiration**

- **FR-026**: Players MUST be able to switch Inspiration on and off beside HP, and see in every section whether they have it. Only the player switches it: rolls and rests MUST NOT change it.

**General**

- **FR-027**: Every change here MUST work outside Edit mode, take at most two taps once the HP area is on screen (not counting typing an amount, and one more to mark damage as a crit), and be saved at once. Canceling an edit MUST NOT take it back.
- **FR-028**: Death saves, conditions, exhaustion and Inspiration MUST survive a reload, a JSON export and import, and a level-up. The list of changes to undo MUST NOT be saved.
- **FR-029**: Characters without these details MUST open with no conditions, no exhaustion, no Inspiration and no death saves.
- **FR-030**: The long rest confirmation MUST say that it lowers exhaustion and, at 0 HP, that it clears the death saves.
- **FR-031**: State changes, including dying, stable, dead, revived, conditions, Inspiration and what was undone, MUST be announced by screen readers and MUST NOT rely on color alone.
- **FR-032**: Nothing here may overflow at 360 pixels wide, and every new touch target MUST be at least 44×44 pixels. HP, AC and initiative MUST stay pinned on phones and tablets.
- **FR-033**: Both PDFs MUST NOT change.

### Key Entities

- **Life state**: conscious, dying, stable or dead. It follows from HP, the death saves and whether a hit killed outright.
- **Death saves**: zero to three successes and zero to three failures. They belong to the character and only matter at 0 HP.
- **Condition**: a name, a short reminder, and whether it is on for the character.
- **Exhaustion**: a level from 0 to 6 on the character.
- **Inspiration**: on or off for the character.
- **Play change**: one thing the player did during play, with a short description and what is needed to take it back. It belongs to the current session on this device, not to the character.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 375×667 pixels, the unconscious state, the death save counts and the death save roll are all visible without scrolling, in every section, as soon as damage takes HP to 0.
- **SC-002**: Every death save, damage and healing rule in this spec is confirmed by a test, for each possible d20 result from 1 to 20 and for amounts just below, at and above the limit for dying outright.
- **SC-003**: A mistaken entry is fully taken back with one undo in under 5 seconds, without the player working out any number.
- **SC-004**: For every kind of change that undo covers, the character after the undo is identical to the character before the change.
- **SC-005**: A player can switch a condition on in under 10 seconds and read its reminder without leaving the sheet.
- **SC-006**: All death saves, conditions, exhaustion and Inspiration are unchanged after a reload and after a JSON export and import.
- **SC-007**: With color removed from the screen, a person can still tell dying, stable and dead apart, and see which conditions are on.
- **SC-008**: Every character saved before this feature opens with no error and the same numbers as before.

## Assumptions

- The reminders for all conditions follow the 2024 rules, to match exhaustion. They are short summaries in the app's own words, not rulebook text.
- Undo covers the last 10 changes until the page is reloaded, as the roadmap suggests, or until the player leaves the sheet, which also empties their roll history today.
- A long rest clears no condition except one level of exhaustion, as the roadmap suggests. Existing behavior, such as restoring all hit dice, stays.
- Sorcery points and death saves are added to the roadmap's list for undo, because rests and damage already change them together.
- Death saves are shared with other players like every other roll. The app has no private rolls today.
- Bonuses to death saves, such as from Bless or a Paladin's aura, are handled by correcting the count by hand.
- A stable character regains HP only when the player enters it. The sheet tracks no time.
- Inspiration is either on or off, and isn't counted.
- This builds on phase 2 (`specs/009-advantage-crits-easy-rolling`), which marks natural 20s and 1s and adds the advantage setting. It was merged on 2026-12-31.

**Out of scope**: changing rolls or speed automatically from conditions, timers for conditions, custom conditions, concentration (phase 4), short rests and limited-use features (phase 5), undoing edits made in Edit mode, redoing an undone change, and features that change what happens at 0 HP (such as Relentless Endurance or Death Ward).
