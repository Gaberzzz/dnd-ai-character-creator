# Feature Specification: Advantage, Crits and Easy Rolling

**Feature Branch**: `claude/play-experience-roadmap-phase-2-84159e`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "docs/play-experience-roadmap.md Phase 2" (a player makes any d20 roll the way the DM calls for it, and spots a crit at once)

## Current Experience

From the play review behind the roadmap, and from reading how the sheet rolls today (2026-12-31, after phase 1 was merged):

- **There is no advantage or disadvantage.** Every attack, save, skill, ability check and initiative roll uses one d20. The player rolls twice and compares the results by eye, which also puts two rolls in everyone's history.
- **A natural 20 or 1 looks like any other roll**, in the pop-up, the roll history and the Owlbear extension.
- **Crit damage is worked out by hand.** Brutal Critical and Savage Attacks can roll their extra dice, but nothing doubles the attack's own dice, Sneak Attack or a smite. Rolling a smite a second time to double it also spends a second slot.
- **Only the small die icon rolls.** Tapping the name or the number beside it does nothing.
- **Saves are spread out on a phone.** Each one sits inside its ability's card, between the ability score and the skills. The Wisdom save is about two screens down.

## Clarifications

### Session 2026-12-31

- Q: After a player rolls with advantage or disadvantage, should the setting go back to normal by itself? → A: Yes, after one roll.
- Q: How should a player choose crit damage for an attack? → A: With one Crit switch per attack, which doubles its damage, Sneak Attack and smites. A natural 20 turns it on for that attack, and the next to-hit roll turns it off.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Roll with advantage or disadvantage (Priority: P1)

The DM says "roll that with advantage". The player picks advantage and makes the roll. The sheet rolls two d20s, uses the higher, and shows both.

**Why this priority**: It comes up in nearly every fight and applies to every kind of d20 roll. Today it takes two rolls and mental arithmetic.

**Independent Test**: Make each kind of d20 roll normally, with advantage and with disadvantage. Check the dice shown, which one counted, and the total.

**Acceptance Scenarios**:

1. **Given** advantage is chosen, **When** the player rolls an attack with +7 and the dice show 9 and 15, **Then** the total is 22, and the result shows both dice, that the 15 counted, and that the roll had advantage.
2. **Given** disadvantage is chosen, **When** the same dice come up, **Then** the total is 16, and the 9 is shown as the one that counted.
3. **Given** advantage is chosen, **When** the player rolls a save, a skill, an ability check, initiative or a spell attack, **Then** it works the same way as for a weapon.
4. **Given** advantage is chosen, **When** the player has made one d20 roll, **Then** the setting is back to normal, and the next d20 roll uses one die.
5. **Given** advantage is chosen, **When** the player rolls damage, healing or a hit die first, **Then** that roll is unaffected, and advantage still applies to the next d20 roll.
6. **Given** disadvantage was chosen by mistake, **When** the player sets it back to normal before rolling, **Then** the next roll uses one die.

---

### User Story 2 - Spot a natural 20 or 1, and roll crit damage (Priority: P1)

The player attacks and a natural 20 comes up. The result says so at once, and that attack's Crit switch turns on. They then roll crit damage for the weapon, and for Sneak Attack or a smite if they use one.

**Why this priority**: A crit is a high point of a session. Today it is easy to miss, and the damage has to be worked out while the table waits.

**Independent Test**: Force a natural 20, a natural 1 and a 15 on an attack and compare how they look. Then roll crit damage for a weapon, Sneak Attack and a smite, and check the dice, the total and the slots.

**Acceptance Scenarios**:

1. **Given** an attack, **When** the d20 that counts shows 20, **Then** the pop-up and the roll history both mark it as a natural 20, in words as well as by its look.
2. **Given** any d20 roll, **When** the die that counts shows 1, **Then** it is marked as a natural 1 in the same way, and can't be confused with a natural 20.
3. **Given** disadvantage and dice of 20 and 6, **When** the result is shown, **Then** it isn't marked as a natural 20, because the 6 counted.
4. **Given** an attack with `1d8 + 4` and its Crit switch on, **When** the player rolls damage, **Then** two d8s are rolled, 4 is added once, and the total is between 6 and 20.
5. **Given** an attack with `1d8 + 4 slashing + 2d6 fire`, **When** the player rolls crit damage, **Then** 2d8 + 4 slashing + 4d6 fire is rolled, and the total is between 10 and 44.
6. **Given** a Rogue with 2d6 Sneak Attack, **When** the player rolls it as a crit, **Then** 4d6 is rolled.
7. **Given** a Paladin with 2nd-level slots left, **When** the player rolls a 2nd-level Divine Smite as a crit, **Then** 6d8 is rolled and one 2nd-level slot is used.
8. **Given** an attack roll of 19 by a Champion Fighter, **When** the player turns on that attack's Crit switch, **Then** its damage rolls as a crit, although the 19 isn't highlighted.
9. **Given** a natural 20 with a longsword, **When** the player looks at their attacks, **Then** the Crit switch is on for the longsword only.
10. **Given** a Crit switch that is on, **When** the player rolls damage and then Sneak Attack, **Then** both are crits, and the switch is still on.
11. **Given** a Crit switch that is on, **When** the player makes another to-hit roll with any attack, **Then** it turns off, unless that roll is a natural 20 with the same attack.
12. **Given** a natural 20 that doesn't count as a crit, **When** the player turns the switch off, **Then** damage rolls normally.

---

### User Story 3 - Tap anywhere on a row to roll (Priority: P2)

A player taps "Stealth +5", on the name, the number or the icon, and it rolls.

**Why this priority**: It makes every roll faster and easier to hit on a phone. It comes second because the icons do work today.

**Independent Test**: Go through every row that can be rolled. Activate each by touch, mouse and keyboard, on its name, its number and the space between them.

**Acceptance Scenarios**:

1. **Given** the sheet outside Edit mode, **When** the player taps the name, the number or the icon of a skill, save, ability check, attack, attack damage or initiative, **Then** that roll is made once.
2. **Given** an attack, **When** the player taps the row with its name and bonus, **Then** it rolls to hit, and **When** they tap the row with its damage, **Then** it rolls damage.
3. **Given** a keyboard, **When** the player moves to a row and presses Enter or Space, **Then** it rolls, and each row is a single stop.
4. **Given** a screen reader, **When** it reaches a row, **Then** it announces what the row rolls and its modifier, and the result after the roll.
5. **Given** Edit mode, **When** the player taps a row, **Then** nothing rolls, and the fields and checkboxes work as today.
6. **Given** a phone, **When** the player scrolls with a finger that starts on a row, **Then** nothing rolls.

---

### User Story 4 - Find any save at once on a phone (Priority: P2)

The DM calls for a Wisdom save. The player opens Stats and sees all six saves at the top.

**Why this priority**: The DM asks for saves without warning, and the whole table waits. It affects phones only.

**Independent Test**: Open Stats on a 375-pixel-wide phone and, without scrolling, check that all six saves show and can be rolled.

**Acceptance Scenarios**:

1. **Given** a phone 375 pixels wide and 667 pixels high, **When** the player opens Stats, **Then** all six saves, with their modifiers, are fully visible without scrolling, and not covered by the pinned strip or the bottom bar.
2. **Given** the same screen, **When** the player looks at the saves, **Then** the ones they are proficient in are marked.
3. **Given** the same screen, **When** the player taps the Wisdom save, **Then** it rolls with the chosen advantage setting.
4. **Given** a tablet or desktop, **When** the player opens the sheet, **Then** each save is where it is today.

---

### User Story 5 - Show the table the same result (Priority: P3)

Other players, and the DM in Owlbear Rodeo, see the same total, both dice and whether it was a crit.

**Why this priority**: Shared rolls already exist and mustn't break, but the player rolling gets most of the value without them.

**Independent Test**: With a second browser and the Owlbear extension open, roll with advantage, a natural 20 and crit damage. Compare all three screens.

**Acceptance Scenarios**:

1. **Given** a second player on the same server, **When** the first rolls with advantage, **Then** the second sees one roll, with the same total, both dice, and which one counted.
2. **Given** the Owlbear extension, **When** a roll is made with disadvantage, **Then** its message shows the right total and a breakdown that names disadvantage and both dice.
3. **Given** a natural 20 or crit damage, **When** it is shared, **Then** the other player and the Owlbear extension can tell from the text what it was.
4. **Given** a roll shared by an older version of the sheet, **When** it appears in the history, **Then** it looks as it does today.

### Edge Cases

- **Both dice the same** (advantage with 12 and 12): both are shown, one is marked as counted, and the total uses 12.
- **Natural 20 on a save, skill, check or initiative**: it is highlighted, but the sheet doesn't say it succeeds. That is the DM's call.
- **High total without a natural 20** (15 + 9 = 24), or a total of 20 or 1 from other dice: no highlight.
- **A damage die that shows 20 or 1**: no highlight. Only a d20 check, save or attack counts.
- **Custom rolls**: the advantage setting doesn't change them or reset after them. A custom roll of a single d20 is highlighted on a 20 or 1. Several d20s aren't.
- **Dice rolled at the table**: a player who never rolls to hit in the app turns the Crit switch on and off by hand. It stays on until they do, and is clearly visible.
- **Changing sections or entering Edit mode**: the Crit switch keeps its state. After a reload, every switch is off.
- **Two attacks with the same name**: a natural 20 turns on only the one that was rolled.
- **Crit damage with no dice** (`1 + 3 bludgeoning`): the total stays 4.
- **Crit damage that can't be read** (`special`): nothing is rolled, and the same message as for normal damage appears.
- **Notes in brackets**: they stay out of crit damage and are shown as not included.
- **Large amounts**: if the normal damage can be rolled, so can the crit, even if doubling takes it past 100 dice.
- **Brutal Critical and Savage Attacks**: they already apply only to crits, so their dice are never doubled. They are offered as today, whether the switch is on or off.
- **Smite crit with no slot left at a level**: that level can't be chosen, as today.
- **Attacks with a saving throw**, such as Breath Weapon, and spells without an attack roll: there is no Crit switch. The name row of a save-based attack doesn't roll.
- **Attack whose bonus can't be read**: no to-hit roll, as today, but it has a Crit switch, and its damage can be rolled.
- **Changing sections** after choosing advantage: the choice stays, and is still visible.
- **Reloading the page**: the setting goes back to normal.
- **Quick double tap on a row**: two rolls, as with the icon today. Only the first uses advantage.

## Requirements *(mandatory)*

### Functional Requirements

**Advantage and disadvantage**

- **FR-001**: Players MUST be able to choose normal, advantage or disadvantage for every attack (weapon or spell), save, skill, ability check and initiative roll.
- **FR-002**: With advantage the sheet MUST roll two d20s and use the higher. With disadvantage it MUST use the lower. The modifier MUST be added once.
- **FR-003**: The result MUST show both dice, which one counted, and whether the roll had advantage or disadvantage, in the pop-up and in the roll history.
- **FR-004**: The setting MUST go back to normal after one d20 roll of a kind listed in FR-001. Other rolls MUST NOT use or reset it.
- **FR-005**: The current setting MUST be visible, and changeable with one tap, wherever such a roll can be made, without scrolling back to find it.
- **FR-006**: The setting MUST NOT be saved with the character or kept after a reload.

**Natural 20s and 1s**

- **FR-007**: When the d20 that counted shows 20 or 1, the pop-up and the roll history MUST mark it as a natural 20 or a natural 1. The two MUST look different from each other and from other rolls.
- **FR-008**: The mark MUST use words or a symbol as well as color, and MUST be announced by screen readers with the result.
- **FR-009**: The mark MUST depend only on the die that counted, not on the total or the die that was dropped, and MUST NOT claim that a roll succeeded or failed.

**Crit damage**

- **FR-010**: Every weapon or spell attack that isn't save-based MUST have a Crit switch, which players can turn on or off at any time, whatever the attack roll was.
- **FR-011**: While an attack's switch is on, its damage MUST roll twice the number of each of its dice and add flat amounts once. It MUST NOT roll once and double the result.
- **FR-012**: While an attack's switch is on, its bonus damage, including smites, MUST roll twice the dice. A smite rolled as a crit MUST use one slot, and the smite choices MUST show the dice that will be rolled.
- **FR-013**: Damage that applies only to crits (Brutal Critical and Savage Attacks) MUST NOT be doubled.
- **FR-014**: A natural 20 on a to-hit roll MUST turn on the switch for that attack only. Any other to-hit roll, with any attack, MUST turn every switch off. Damage rolls MUST NOT change a switch.
- **FR-015**: Whether a switch is on MUST be clear beside the damage it affects, without relying on color, and a change MUST be announced by screen readers. With the switch off, rolling damage MUST take one tap, as today.
- **FR-016**: Crit damage MUST be labeled as such in the pop-up and the roll history, with the same breakdown as normal damage.

**Tapping rows**

- **FR-017**: Outside Edit mode, the whole row (name, number and icon) MUST make the roll for ability checks, saves, skills, initiative, attacks and attack damage. One activation MUST make exactly one roll.
- **FR-018**: Each such row MUST work by touch, mouse and keyboard, be a single keyboard stop, show where the focus is, and tell screen readers what it rolls.
- **FR-019**: Rows that can be rolled MUST look different from text that can't, without needing a mouse to hover.
- **FR-020**: Scrolling MUST NOT make a roll, and in Edit mode rows MUST NOT roll.

**Saves on a phone**

- **FR-021**: On phones, all six saves MUST be together at the top of Stats, with their modifiers and a mark for proficiency.
- **FR-022**: On phones, each save MUST appear only once in Stats outside Edit mode. Proficiency and bonuses MUST still be editable in Edit mode on every screen size.

**Shared rolls**

- **FR-023**: A roll with advantage or disadvantage MUST be shared as one roll, with the same total and breakdown that the player sees.
- **FR-024**: The shared text MUST be enough to tell advantage or disadvantage, both dice, a natural 20 or 1, and crit damage, including in an Owlbear extension that hasn't been updated.
- **FR-025**: Rolls shared without the new details MUST still be shown as they are today.

**General**

- **FR-026**: Normal rolls, normal damage and healing MUST give the same results as before.
- **FR-027**: Nothing added here may overflow at 360 pixels wide, and every new or changed touch target MUST be at least 44×44 pixels.
- **FR-028**: Saved characters, the JSON export and both PDFs MUST NOT change.

### Key Entities

- **Roll setting**: normal, advantage or disadvantage for the next d20 roll. It belongs to the current session on this device, not to the character.
- **d20 roll**: the one or two dice rolled, the die that counted, the setting used, the modifier and the total, and whether the die that counted was a natural 20 or 1.
- **Crit switch**: on or off for one attack. It belongs to the current session on this device, not to the character.
- **Damage roll**: the dice, flat amounts, types and total, and whether it was a crit.
- **Shared roll**: a copy of a roll that other players and the Owlbear extension see, with the character's name.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A player can make any d20 roll with advantage or disadvantage in two taps once its row is on screen.
- **SC-002**: In 1,000 rolls each, advantage always uses the higher die and disadvantage the lower, and every breakdown matches its total.
- **SC-003**: In 1,000 crit rolls of every example in this spec, all totals fall in the stated range, and the dice shown are exactly twice the normal number.
- **SC-004**: After a natural 20, a player can roll the weapon's crit damage in one tap, without leaving the section.
- **SC-005**: At 375×667 pixels, all six saves are visible in Stats without scrolling, and any of them can be rolled with one tap.
- **SC-006**: Every row that can be rolled works by touch, mouse and keyboard, with no exceptions across Stats, Actions and initiative.
- **SC-007**: With color removed from the screen, a person can still tell natural 20s, natural 1s and other rolls apart.
- **SC-008**: For every kind of roll here, the roller, a second player and the Owlbear extension show the same total and breakdown.

## Assumptions

- The setting goes back to normal after one roll, so that it isn't left on by mistake. A player with lasting advantage chooses it again for each roll.
- Only a natural 20 is highlighted. Players whose features crit on a 19 or 18 turn on the Crit switch themselves, which is why it is always available.
- Crits follow the standard rule in both the 2014 and 2024 editions for weapon attacks: roll all the attack's damage dice twice, and add modifiers once.
- A crit doubles all of the attack's bonus damage dice. For a bonus that a DM rules isn't doubled, the player turns the switch off for that roll.
- Advantage and disadvantage cancel out at the table, so the player simply leaves the setting on normal.
- "Phone" means the widths at which the sheet shows one section at a time with the bottom bar, as today.
- Spell buttons already include their label in the tappable area, so they keep their current form. Spell attacks still follow the advantage setting and have a Crit switch.
- This builds on phase 1 (`specs/008-correct-roll-numbers`), which reads damage with several dice groups. It was merged on 2026-12-31.

**Out of scope**: applying advantage automatically from conditions or features, rolling three dice (Elven Accuracy), rerolls (Halfling Luck), house rules for crits, recognizing wider crit ranges, 3D dice, death saves (phase 3), and casting spells with slots (phase 4).
