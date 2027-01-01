# Feature Specification: Correct Roll Numbers

**Feature Branch**: `claude/app-ui-ux-review-0c310e`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "Phase 1" (of `docs/play-experience-roadmap.md`: every number the sheet shows or rolls matches the character)

## Current Experience

Checked on 2026-12-31 by playing a level 5 Paladin in the app and by running the app's own dice rules on sample attacks and characters:

- **Initiative ignores bonuses.** A character with Dexterity 10 and +5 initiative saved (from the Alert feat) shows and rolls +0. Changing it to +9 in Edit and saving still shows +0.
- **Damage the app can't read becomes a d20, with no warning.** Each of these gives anything from 1 to 20:

  | What the sheet says | Correct result |
  |---|---|
  | `1d8 + 4 slashing + 2d6 fire` (a flaming sword) | 7–24 |
  | `1d8 + 3 slashing (+2 while raging)` | 4–11, before the rage bonus |
  | `1 + 3 bludgeoning` (an unarmed strike) | 4 |
  | The *Heal* spell | 70 |
  | The *Regenerate* spell's healing each turn | 4 |

- **Damage can be negative.** `1d4 - 3` can give −2.
- **Attacks with a saving throw roll to hit.** Breath Weapon reads "DC 13 DEX to hit" and rolls a d20 + 13. Generated characters are given save-based attacks in exactly this form.
- **Smites are free.** Divine Smite rolls its damage without using a spell slot, and can be rolled with no slots left.
- **Bonus damage appears where it can't apply.** Breath Weapon offers Divine Smite.
- **Multiclass characters get the wrong bonus damage**, because only the first class is checked, at the character's total level:

  | Character | Today | Correct |
  |---|---|---|
  | Rogue 1 / Fighter 4 | 3d6 Sneak Attack | 1d6 |
  | Fighter 1 / Rogue 4 | No Sneak Attack | 2d6 |
  | Paladin 2 / Sorcerer 9 | Improved Divine Smite | None before Paladin 11 |

- **Two spells roll the wrong dice.** *Toll the Dead* at level 5 should deal 2d12 to a wounded target, but rolls 1d12. *Prayer of Healing* should restore 2d8 plus the casting modifier, but rolls 1d4 plus it.
- **Extra critical dice are always d6**, whatever the weapon. A Barbarian's greataxe should add d12s.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Roll the damage the attack really does (Priority: P1)

A player hits with a flaming sword, an unarmed strike or a healing spell, and rolls. The result uses every part of what is written on the sheet and shows how it was reached. If the app can't read what is written, it says so and doesn't invent a number.

**Why this priority**: A believable wrong number is the worst failure, because nobody at the table notices it. It affects magic weapons, versatile weapons, unarmed strikes and some healing.

**Independent Test**: Give a character the attacks in the table above and roll each one many times. Every result falls in the correct range, and its breakdown adds up.

**Acceptance Scenarios**:

1. **Given** an attack with `1d8 + 4 slashing + 2d6 fire`, **When** the player rolls damage, **Then** the total is between 7 and 24, and the breakdown shows the slashing and fire parts separately.
2. **Given** an attack with `1 + 3 bludgeoning`, **When** the player rolls damage, **Then** the result is 4.
3. **Given** the *Heal* spell, **When** the player rolls its healing, **Then** the result is 70.
4. **Given** an attack with `1d8 + 3 slashing (+2 while raging)`, **When** the player rolls damage, **Then** the total is between 4 and 11, and the note in brackets is shown with the result as not included.
5. **Given** an attack whose damage is `special`, **When** the player rolls damage, **Then** nothing is rolled, and a message names the attack, shows the text that couldn't be read and gives an example that works.
6. **Given** an attack with `1d8 + STR slashing`, **When** the player rolls damage, **Then** nothing is rolled, rather than only the 1d8.

---

### User Story 2 - Roll initiative with every bonus (Priority: P1)

A player with the Alert feat, or any other initiative bonus, sees their real initiative on the sheet and rolls with it.

**Why this priority**: Initiative starts every fight. Today the bonus is lost and the player can't correct it, even by editing.

**Independent Test**: Open a character with Dexterity 10 and a +5 initiative bonus. Check the number shown and rolled, edit it, reload, and change Dexterity.

**Acceptance Scenarios**:

1. **Given** a character with Dexterity 10 and a +5 initiative bonus, **When** the sheet opens, **Then** initiative shows +5, and a roll adds 5.
2. **Given** a player in Edit mode, **When** they set initiative to +9 and save, **Then** the sheet shows and rolls +9, also after a reload.
3. **Given** a character with Dexterity 10 and a +5 bonus, **When** the player raises Dexterity to 14, **Then** initiative becomes +7.
4. **Given** an initiative the player edited, **When** the character levels up without an initiative change, **Then** the edited bonus is kept.
5. **Given** a character saved before this change with Dexterity 10 and initiative +5, **When** it is opened, **Then** it shows and rolls +5.

---

### User Story 3 - Use attacks that call for a saving throw (Priority: P2)

A player uses Breath Weapon. The sheet tells them which save to ask the DM for and its DC, and lets them roll only the damage.

**Why this priority**: Every generated character with such an attack is affected, and today's label is misleading. It comes after the first two because players who know the rules can work around it.

**Independent Test**: Open a character with a save-based attack and a weapon. Check the label and the rolls offered for each.

**Acceptance Scenarios**:

1. **Given** an attack with "DC 13 DEX", **When** the player views it, **Then** it reads as a Dexterity save with DC 13, without "to hit".
2. **Given** the same attack, **When** the player looks for something to roll, **Then** only damage is offered.
3. **Given** a weapon with "+7", **When** the player views it, **Then** it shows "+7 to hit" and can be rolled, as today.
4. **Given** an attack with no readable bonus or DC, **When** the player views it, **Then** its text is shown as written and no to-hit roll is offered.

---

### User Story 4 - Pay for a smite with a spell slot (Priority: P2)

A Paladin hits, chooses a slot for Divine Smite, and rolls. The slot is spent in the same step, and the choices show what is left.

**Why this priority**: Forgetting the slot gives free damage, and remembering it means leaving the Actions section in the middle of a turn.

**Independent Test**: With a level 5 Paladin, smite until there are no slots left. Check the count in the Spells section after each one.

**Acceptance Scenarios**:

1. **Given** a level 5 Paladin with all slots left, **When** the player rolls a 2nd-level Divine Smite, **Then** 3d8 is rolled and one 2nd-level slot is used.
2. **Given** no 2nd-level slots left, **When** the player opens the smite choices, **Then** 2nd level can't be chosen, and 1st level still can.
3. **Given** no slots left at all, **When** the player views an attack, **Then** it is clear that Divine Smite isn't available and why.
4. **Given** a smite rolled by mistake, **When** the player restores the slot in the Spells section, **Then** the count goes back, as it does today.
5. **Given** a Warlock 5 with Eldritch Smite, **When** the player uses it, **Then** it rolls 4d8 and one pact slot is used.

---

### User Story 5 - Get the right bonus damage for the build (Priority: P3)

A multiclass character is offered each bonus damage feature at the right strength, only on attacks it can apply to.

**Why this priority**: It affects fewer characters, but those are wrong on every hit.

**Independent Test**: Open the three multiclass characters above, listing their classes in either order, and compare the bonus damage offered.

**Acceptance Scenarios**:

1. **Given** a Rogue 1 / Fighter 4, **When** the player views a rapier, **Then** Sneak Attack is 1d6, whichever class is listed first.
2. **Given** a Fighter 1 / Rogue 4, **When** the player views a shortbow, **Then** Sneak Attack is 2d6.
3. **Given** a Paladin 2 / Sorcerer 9, **When** the player views a longsword, **Then** Improved Divine Smite isn't offered.
4. **Given** a Paladin with a longsword, a javelin, a longbow and Breath Weapon, **When** the player views them, **Then** Divine Smite is offered on the longsword and the javelin only.
5. **Given** a Barbarian 9 with a greataxe, **When** the player rolls Brutal Critical, **Then** 1d12 is rolled.
6. **Given** a Paladin with a weapon the app doesn't recognize, such as "Moonbrand", **When** the player views it, **Then** Divine Smite is still offered.

### Edge Cases

- **Result below zero** (`1d4 - 3`): the total is 0, and the breakdown shows why.
- **Odd but readable text**: capitals, missing spaces, `d8` for one die, several words for a damage type (`1d8 magical slashing`) and no damage type are all read.
- **Empty damage**: no damage roll is offered.
- **Too many dice**: amounts above what the custom roll box accepts (100 dice, 1,000 sides) count as unreadable.
- **Notes in brackets**, such as `1d8 + 3 slashing (1d10 + 3 two-handed)`: only the part outside the brackets is rolled, and the note is shown.
- **Spells with a choice of die**, such as *Toll the Dead*: both choices roll the same number of dice, which grows with the character's level.
- **A spell listed among the attacks**, such as *Fire Bolt*: it can be rolled to hit, but isn't offered weapon bonus damage.
- **Initiative cleared or unreadable in Edit**: the bonus is removed, and initiative goes back to the Dexterity modifier.
- **Initiative lowered below Dexterity by the player**: the lower number is kept.
- **Save-based attack with a DC but no ability**: it reads as a save with that DC, and no to-hit roll is offered.
- **Smiting with both ordinary and pact slots**: Divine Smite can use either, and each choice says which it will spend.
- **Slots higher than a Paladin's own**, from a second casting class: they can be used, and damage stops rising at 5d8.
- **A character saved with one class in the old form**: it behaves like a single-class character today.
- **Shared rolls**: other players and the Owlbear extension see the same total and breakdown. Rolls that weren't made aren't shared.

## Requirements *(mandatory)*

### Functional Requirements

**Damage and healing**

- **FR-001**: Damage and healing rolls MUST include every dice group and every flat amount written outside brackets, whether added or subtracted.
- **FR-002**: The sheet MUST accept amounts with no dice, such as "70" or "1 + 3 bludgeoning".
- **FR-003**: The result MUST show each die rolled, the flat amounts and the total. When damage has more than one type, it MUST show which part is which.
- **FR-004**: Text in brackets MUST NOT be rolled. It MUST be shown with the result as not included.
- **FR-005**: When any part outside brackets can't be read, the sheet MUST NOT roll, add to the roll history or share anything. It MUST show a message that names the attack or spell, shows the text, and gives a working example.
- **FR-006**: That message MUST be visible in whatever section the player is in, and MUST be announced by screen readers.
- **FR-007**: A damage or healing total MUST NOT be below 0.

- **FR-024**: When a spell's damage die depends on the target, both choices MUST roll the number of dice for the character's level.
- **FR-025**: *Prayer of Healing* MUST roll 2d8 plus the spellcasting modifier.

**Initiative**

- **FR-008**: Initiative MUST be the Dexterity modifier plus the character's initiative bonus. The number shown, the number rolled and the number in both PDFs MUST match.
- **FR-009**: Players MUST be able to set initiative in Edit mode. The difference from the Dexterity modifier MUST be kept as the bonus, through reloads, JSON export and import, and level-ups that don't change it.
- **FR-010**: Changing Dexterity MUST change initiative by the same amount and keep the bonus.
- **FR-011**: For characters saved before this change, an initiative above the Dexterity modifier MUST be kept as a bonus.

**Attacks**

- **FR-012**: An attack with a save DC MUST show the save's ability, when known, and the DC, and MUST NOT offer a to-hit roll.
- **FR-013**: An attack MUST offer a to-hit roll only when its bonus can be read. Otherwise its text is shown as written.

**Smites and bonus damage**

- **FR-014**: Rolling Divine Smite or Eldritch Smite MUST use one slot of the chosen level in the same step.
- **FR-015**: Smite choices MUST be based on the character's own slots, show how many are left at each level, and not allow a level with none left.
- **FR-016**: Eldritch Smite MUST use only pact slots. Divine Smite MUST be able to use ordinary and pact slots.
- **FR-017**: Bonus damage that depends on a class level MUST use the level of the class that grants it, and MUST be found whichever class is listed first.
- **FR-018**: Bonus damage MUST NOT be offered on save-based attacks, on spells listed as attacks, or on weapons known not to qualify: melee-only features on ranged weapons, and Sneak Attack on weapons that are neither finesse nor ranged.
- **FR-019**: A weapon that can be used in melee MUST count as a melee weapon, even if it can also be thrown.
- **FR-020**: When the app doesn't recognize a weapon, it MUST offer the bonus damage and leave the decision to the player.
- **FR-021**: Brutal Critical and Savage Attacks MUST roll the weapon's own die. When that die can't be read, they MUST NOT roll and MUST say why.

**General**

- **FR-022**: Characters saved or exported before this change MUST open with no other numbers changed.
- **FR-023**: Attacks, saves, skills, ability checks and custom rolls that are correct today MUST give the same results as before.

### Key Entities

- **Damage amount**: what an attack or spell deals or heals. It has one or more parts, each with dice or a flat amount and an optional damage type, plus an optional note that isn't rolled.
- **Attack**: a name, a damage amount, and either a to-hit bonus or a saving throw (ability and DC).
- **Initiative bonus**: what a character adds to initiative beyond Dexterity. It belongs to the character and is saved with it.
- **Bonus damage feature**: extra dice from a class, race or feature, the class level it depends on, the attacks it can apply to, and the kind of slot it uses, if any.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 1,000 rolls of every example in this spec, all results fall within the correct range, and every breakdown adds up to its total.
- **SC-002**: No text that can't be read ever produces a number, across a test set of at least 20 unreadable examples.
- **SC-003**: The initiative shown, rolled and printed in both PDFs is the same for every test character.
- **SC-004**: A player can roll a smite and spend its slot in two taps from the attack, without leaving the section.
- **SC-005**: Bonus damage is correct for every multiclass example in this spec, in either class order.
- **SC-006**: Every character in the existing test set opens with unchanged numbers, except for the errors this feature corrects.

## Assumptions

- Divine Smite keeps the 2014 rules the app uses today: it is added to a melee weapon hit, costs a slot, deals 2d8 plus 1d8 per slot level above 1st, and stops at 5d8. The extra 1d8 against undead and fiends stays a reminder.
- Attacks stay as text that the player can edit. Weapon types are judged by name, using the standard weapon list, and a name such as "Flame Tongue Longsword" counts as a longsword.
- The sheet can't know whether a thrown weapon is being thrown, so it offers melee bonus damage and trusts the player.
- An initiative below the Dexterity modifier on an older character is treated as out of date, not as a penalty, because the sheet never updated it when Dexterity changed. For the same reason, a few older characters whose Dexterity was lowered may show a bonus they don't have, which the player can edit.
- Once the slot is spent, the smite counts as used. General undo is phase 3 of the roadmap.
- The custom roll box keeps the formulas it accepts today and already refuses what it can't read.

**Out of scope**: advantage, natural 20 highlights and doubling dice on a crit (phase 2), casting spells with slots and healing that grows with slot level (phase 4), turning attacks into structured forms, and changing what the AI writes.
