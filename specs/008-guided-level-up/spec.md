# Feature Specification: Guided Level-Up Decisions

**Feature Branch**: `claude/charming-fermi-6agi9k`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "Guided level-up decisions. Pressing Level Up opens a short form, before the AI step, where the player makes the decisions the app can work out itself: class to level or multiclass, hit points, and ASI or feat. Rules are 2024 by default, can choose 2014. A DM house rules switch reveals 'Both ASI and feat' and a DM bonus feat or ASI at any level. A review step shows what will change before it is applied. The app applies class level, HP and ability score increases; the AI writes feature descriptions, suggests feats and spells, and updates the play style. A notes box covers homebrew. Subclass and spells stay as AI questions, with a free-text answer box, and spells allow multiple picks."

## Current Experience

Checked on 2026-12-28 by reading the app's level-up code:

- Level Up opens a text request that reads "Level up 1 level of {first class}". To level another class or multiclass, the player must know to edit it.
- The AI is told to ask about a subclass, an ability score improvement (ASI) or feat, and new spells. Nothing checks that it did, and it is not told to ask about hit points.
- When the AI offers options, the player can pick only one and can't type another answer.
- The AI sets the new class level, hit points and ability scores, and the result replaces the character without a review.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose the class and hit points (Priority: P1)

A player presses Level Up and sees a short form. They pick which class gains the level, or add a new one, then take average hit points or enter their roll. The app applies those choices exactly.

**Why this priority**: Every level-up needs these two decisions, and neither is asked for today.

**Independent Test**: Level a Fighter 4 / Rogue 1 as a Rogue with average hit points. Confirm the result is Fighter 4 / Rogue 2 with the correct hit points and hit dice, whatever the AI replied.

**Acceptance Scenarios**:

1. **Given** a Fighter 4 / Rogue 1, **When** the player presses Level Up, **Then** the form offers "Fighter 4 → 5", "Rogue 1 → 2" and "Add a new class".
2. **Given** a Fighter 4 with Constitution 14 and no other hit point bonuses, **When** the player takes the average for Fighter 5, **Then** maximum and current hit points each rise by 8.
3. **Given** the same character, **When** the player enters a roll of 3, **Then** maximum and current hit points each rise by 5.
4. **Given** a Fighter with Strength 16 and Intelligence 10, **When** the player adds Wizard, **Then** the form warns that Wizard needs Intelligence 13, and lets them continue only after they confirm that the DM allows it.
5. **Given** a single-class character, **When** the form opens, **Then** their class is already selected.

---

### User Story 2 - Choose an ASI or a feat (Priority: P1)

When the new class level grants an ASI or feat, the form asks which one the player wants. When it doesn't, the form doesn't ask.

**Why this priority**: Missing this choice makes a character permanently weaker, and today it depends on the AI remembering to ask.

**Independent Test**: Check the form for every class at every new level from 1 to 20. Confirm that the choice appears exactly at the levels that grant one.

**Acceptance Scenarios**:

1. **Given** a Wizard 3, **When** the player levels Wizard, **Then** they must choose an ASI or a feat before continuing.
2. **Given** a Fighter 3, **When** the player adds Rogue, **Then** no ASI or feat is offered, although the total level becomes 4.
3. **Given** a Fighter 5, **When** the player levels Fighter, **Then** an ASI or feat is offered.
4. **Given** an ASI, **When** the player assigns it, **Then** they can add 2 to one ability or 1 to each of two, and no score can go above 20.
5. **Given** a feat, **When** the player chooses it, **Then** they can type its name or ask for suggestions, and record any ability score increase it gives.
6. **Given** a Fighter 5 whose ASI on reaching Fighter 6 raises Constitution from 15 to 16, **When** the level-up is applied, **Then** the new modifier counts for all 6 levels of hit points.

---

### User Story 3 - Review before applying (Priority: P2)

After the AI has filled in the rest, the player sees what will change. They apply it, go back, or cancel.

**Why this priority**: It lets the player catch a mistake before it replaces their character.

**Independent Test**: Complete a level-up to the review. Confirm that the listed changes match the applied sheet, and that cancelling leaves the character unchanged.

**Acceptance Scenarios**:

1. **Given** a finished AI reply, **When** the review opens, **Then** it shows old and new values for class levels, hit points and ability scores, every feature, feat, spell, attack and proficiency added or removed, and any other changed value.
2. **Given** the review, **When** the player applies it, **Then** the sheet opens with exactly the changes listed.
3. **Given** the review, **When** the player goes back, **Then** the form still holds their choices and the character is unchanged.
4. **Given** the review, **When** the player cancels, **Then** the sheet reopens with the character as it was before.

---

### User Story 4 - DM house rules (Priority: P2)

A DM awards something extra, such as both an ASI and a feat, or a bonus feat at a story milestone. The player turns on "DM house rules" and records it.

**Why this priority**: Many tables do this, but it must not look like a standard option.

**Independent Test**: Confirm that no house-rule option is visible with the switch off. Turn it on and take both an ASI and a feat at level 4, then a bonus feat at level 5.

**Acceptance Scenarios**:

1. **Given** a new level-up, **When** the form opens, **Then** "DM house rules" is off and none of its options are visible.
2. **Given** the switch is on at a level that grants an ASI or feat, **When** the player chooses "Both ASI and feat", **Then** both are applied.
3. **Given** the switch is on at any level, **When** the player adds a DM bonus, **Then** they can take one extra ASI or one extra feat, on top of anything the level grants.
4. **Given** house-rule choices were made, **When** the player turns the switch off, **Then** those choices are not applied.

---

### User Story 5 - Answer the AI's questions freely (Priority: P2)

When the AI asks about a subclass, feat or spells, the player can pick an option or type their own answer. For spells, they can pick several.

**Why this priority**: Characters often learn more than one spell, and official or homebrew options may be missing from the AI's list.

**Independent Test**: Answer a spell question with two listed spells and one typed spell. Confirm that all three are added.

**Acceptance Scenarios**:

1. **Given** a question with options, **When** it shows, **Then** a text box for another answer shows with it.
2. **Given** a spell question, **When** the player picks several options and types another, **Then** all of them are sent as one answer.
3. **Given** a subclass question, **When** the player picks an option, **Then** only that one is used.

---

### User Story 6 - Choose the rules edition (Priority: P3)

A player at a 2014 table sets their character to the 2014 rules. The choice stays with the character.

**Why this priority**: 2024 suits most new characters, but the editions grant subclasses and some features at different levels.

**Independent Test**: Set a character to 2014, level it, export and import it, and start another level-up. Confirm that 2014 is still selected.

**Acceptance Scenarios**:

1. **Given** a character with no saved edition, **When** the form opens, **Then** 2024 is selected.
2. **Given** a character levelled under 2014, **When** it is reopened, or exported and imported, **Then** the next level-up starts on 2014.
3. **Given** a Fighter 18 on 2024, **When** the player levels Fighter, **Then** the choice includes an Epic Boon feat. On 2014 it is a normal ASI or feat.

---

### User Story 7 - Correct spell slots (Priority: P1)

A player opens a Paladin, Ranger, Eldritch Knight or Arcane Trickster and sees the spell slots the rules give them, on the sheet and in the PDF.

**Why this priority**: The sheet shows too few slots at many levels today, whether or not the character levels up. It can be released on its own.

**Independent Test**: Compare the slots of every spellcasting class at every level, in both editions, with the published class tables.

**Acceptance Scenarios**:

1. **Given** a Ranger 5, **When** the sheet opens, **Then** it shows four 1st-level and two 2nd-level slots. Today it shows three 1st-level slots.
2. **Given** an Eldritch Knight Fighter 7, **When** the sheet opens, **Then** it shows four 1st-level and two 2nd-level slots.
3. **Given** a Paladin 1, **When** the sheet opens, **Then** it shows two 1st-level slots under 2024 and none under 2014.
4. **Given** a Ranger 3 / Wizard 1, **When** the sheet opens, **Then** it has the slots of a 3rd-level caster under 2024 and a 2nd-level caster under 2014.

---

### Edge Cases

- **Total level 20:** Level Up stays unavailable, as today.
- **Homebrew or unrecognized class:** the player can type a class name and give its hit die. It grants an ASI or feat at levels 4, 8, 12, 16 and 19.
- **Class with no known multiclass requirement:** the form says it can't check, and doesn't block.
- **Missing or unreadable hit points or ability score:** the form asks for the value before continuing.
- **Low Constitution:** a level always adds at least 1 hit point before other bonuses.
- **Impossible roll:** a roll below 1 or above the class's hit die is rejected with the allowed range.
- **Score already at its limit:** it can't be raised by an ASI. If no score can be raised, the player must take a feat.
- **Player changes class or edition after making later choices:** choices that no longer apply are dropped, and the rest are kept.
- **AI reply disagrees with the form:** the player's choices win.
- **AI asks again about something settled in the form:** the form's choice stands, whatever the answer.
- **AI skips a required question:** if the subclass or a requested feat is still open, the app asks for it itself, with a text box.
- **AI request fails:** the error shows, the form keeps its choices and any answers already given, and the player can retry. The character is unchanged.
- **Notes that contradict a form choice:** the form choice wins for class level, hit points and ability scores.

## Requirements *(mandatory)*

### Functional Requirements

**Form and class**

- **FR-001**: Level Up MUST open a form that replaces today's free-text request and handles one level at a time.
- **FR-002**: The form MUST offer every current class with its old and new level, and an option to add a class the character doesn't have.
- **FR-003**: When a class is added, the form MUST check the multiclass ability score requirements of the new class and all current classes, and name any that aren't met.
- **FR-004**: Unmet requirements MUST block the level-up until the player confirms that the DM allows it. This confirmation MUST NOT depend on the "DM house rules" switch.

**Hit points**

- **FR-005**: The player MUST choose either the fixed average for the class's hit die or a roll they enter. The form MUST show the resulting maximum hit points.
- **FR-006**: The app MUST add the Constitution modifier to the hit points gained. If that modifier rises in this level-up, the increase MUST also apply to all earlier levels.
- **FR-007**: The form MUST have an adjustment for other hit point bonuses, filled in for Tough, Dwarven Toughness and Draconic Resilience when the character has them or gains them in the form. The player can change it.
- **FR-008**: Current hit points MUST rise by the same amount as the maximum, and the new level's hit die MUST be added.

**ASI and feats**

- **FR-009**: The form MUST require an ASI or feat choice when the new level **in the chosen class** is 4, 8, 12, 16 or 19, or is 6 or 14 for Fighter or 10 for Rogue. It MUST NOT show the choice at other levels unless the DM bonus is used.
- **FR-010**: An ASI MUST be either +2 to one ability or +1 to two different abilities, up to a score of 20.
- **FR-011**: For a feat, the player MUST be able to type a name or ask the AI for suggestions, and record an ability score increase that the feat gives. For a suggested feat, the app MUST ask for this before the review.
- **FR-012**: Under the 2024 rules, level 19 MUST also offer an Epic Boon feat, whose ability score increase can reach 30.

- **FR-027**: The app MUST apply the ability score increases that a class gives at level 20: Barbarian (+4 Strength and Constitution, up to 24 under 2014 or 25 under 2024) and, under 2024, Monk (+4 Dexterity and Wisdom, up to 25). The form MUST show them.

**DM house rules**

- **FR-013**: The form MUST have a "DM house rules" switch that is off at the start of every level-up.
- **FR-014**: Only while the switch is on, the form MUST offer "Both ASI and feat" at levels that grant a choice, and one DM bonus ASI or feat at any level.
- **FR-015**: Turning the switch off MUST remove the choices made under it.

**Rules edition**

- **FR-016**: Each character MUST have a rules edition, 2024 or 2014, that can be changed in the form. Characters without one MUST use 2024.
- **FR-017**: The edition MUST be saved with the character when the level-up is applied, and kept through reloads, export and import.
- **FR-018**: The AI MUST be told the character's edition and follow it for class features, subclass levels, feats and spells.

**AI step**

- **FR-019**: The app itself MUST apply class level, hit points, hit dice and ability score increases, and MUST ignore any different values from the AI.
- **FR-020**: The AI MUST receive every form choice and the player's notes. It MUST supply feature descriptions, other class changes and an updated play style.
- **FR-021**: Subclass and spell choices, and requested feat suggestions, MUST be asked as questions during the AI step.
- **FR-022**: Every question MUST accept a typed answer, with or without options. Spell questions MUST accept several options plus typed answers. Other questions MUST accept one answer.
- **FR-023**: The form MUST have an optional notes box for homebrew and other requests.

**Review**

- **FR-024**: Before the character changes, a review MUST list every change the player can see on the sheet, with old and new values where a value is replaced.
- **FR-025**: The player MUST be able to apply the changes, go back with their form choices kept, or cancel. The character MUST NOT change until they apply.
- **FR-026**: If the AI step fails, the form choices MUST be kept and the character MUST stay unchanged.

**Spell slots**

- **FR-028**: A character with one spellcasting class MUST have the slots in that class's own table for their edition, for all classes including Eldritch Knight and Arcane Trickster.
- **FR-029**: A character with several spellcasting classes MUST have the slots the multiclass rules of their edition give: Paladin and Ranger levels are halved, rounding up under 2024 and down under 2014; Artificer levels are halved, rounding up; and Eldritch Knight and Arcane Trickster levels are divided by three, rounding down. Warlock slots stay separate.

### Key Entities

- **Level-up choices**: the player's decisions for one level: class, hit points, ASI or feat, house-rule extras, requirement override and notes. They are discarded when the level-up is applied or cancelled.
- **Rules edition**: 2024 or 2014. It belongs to the character and is part of its exported file.
- **Pending level-up**: the character as it would be after the choices and the AI's additions. It becomes the character only when applied.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The ASI or feat choice appears at 100% of the class levels that grant one, and at none that don't, for the 12 core classes and Artificer in both editions.
- **SC-002**: In a test set covering single-class, multiclass and Constitution-increase level-ups, 100% of final class levels, hit points, hit dice and ability scores match the player's choices, even when the AI's reply contains different values.
- **SC-003**: 100% of the values that differ between the old and new sheet appear in the review.
- **SC-004**: Cancelling at any step, or a failed AI step, leaves the character unchanged in 100% of tests.
- **SC-005**: A player taking average hit points at a level with no ASI or feat can complete the form in 30 seconds or less.
- **SC-006**: All characters that load today still load and can be levelled up.
- **SC-007**: Spell slots match the published tables for 100% of spellcasting classes and levels, in both editions.

## Assumptions

- "2024 by default" also applies to existing characters, because they don't record an edition.
- The edition affects level-ups and spell slots only. Changing it doesn't rewrite what the character already has, and it is separate from the PDF edition choice.
- Choosing an edition when generating a new character is out of scope.
- The app trusts the player on DM permission. There are no DM accounts or approvals.
- Feat prerequisites are not checked by the app. The player and DM decide.
- The form doesn't find or repair choices missed at earlier levels.
- The app doesn't roll hit points for the player in this feature.
- A player who gains several levels repeats the form for each one.
- Moving subclass and spell choices into the form is left for a later feature.
- Importing a file is no longer offered during a level-up. The player cancels first, then imports as usual.
- Choosing the AI model, and starting on the free one, works as it does today.
