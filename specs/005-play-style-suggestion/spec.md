# Feature Specification: Play Style Suggestion

**Feature Branch**: `claude/fervent-rubin-pcq6q0`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "I want the llm to output a suggested play style for the generated build and display it somewhere on the character sheet"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See how to play a new character (Priority: P1)

A player generates a character, for example "a level 5 half-elf ranger who hunts undead". The sheet opens with a short "Play Style" section written for that build. It says what role the character fills, what to do on a typical turn in combat, and what they are good at outside combat. The player can start playing without first working out how the features, spells and attacks fit together.

**Why this priority**: This is the request itself. It is useful without the other stories.

**Independent Test**: Generate a martial character, a spellcaster and a multiclass character. Confirm each sheet opens with a play style that covers the three topics and names abilities that are on that sheet.

**Acceptance Scenarios**:

1. **Given** a player on the generator page, **When** they generate a new character, **Then** the sheet opens with a Play Style section visible without changing tabs.
2. **Given** a generated character, **When** the player reads the play style, **Then** it covers combat role, a typical turn in combat, and strengths outside combat.
3. **Given** a generated character, **When** the play style names a feature, spell, cantrip or attack, **Then** that item appears on the character's sheet.
4. **Given** a prompt that asks for a way of playing (e.g. "a wizard who avoids killing"), **When** the character is generated, **Then** the play style follows that request.
5. **Given** a multiclass character, **When** the play style is shown, **Then** it explains how to use the classes together.

---

### User Story 2 - Play style keeps up with level-ups (Priority: P2)

A player levels up a character and gains a subclass, feature or spell. The play style is rewritten for the new build, so it doesn't keep giving advice for the old one.

**Why this priority**: Level-ups often change how a character plays, and outdated advice misleads. New characters still benefit without this story.

**Independent Test**: Level a rogue from 2 to 3, choosing a subclass. Confirm the play style changes to reflect it.

**Acceptance Scenarios**:

1. **Given** a character with a play style, **When** a level-up completes, **Then** the sheet shows a play style written for the levelled-up build.
2. **Given** a character saved without a play style, **When** a level-up completes, **Then** the character gains one.
3. **Given** a level-up that returns no new play style, **When** it completes, **Then** the level-up still succeeds and the existing play style is kept.

---

### User Story 3 - Edit and keep the play style (Priority: P3)

A player wants to adjust the advice. They edit it like other text on the sheet, and it is saved with the character file.

**Why this priority**: The sheet's other text is already editable and saved. The play style should behave the same way, but reading it is the main value.

**Independent Test**: Edit the play style, export the character, import the file, and confirm the edited text appears.

**Acceptance Scenarios**:

1. **Given** the sheet is in edit mode, **When** the player changes the play style and leaves edit mode, **Then** the new text is shown.
2. **Given** a character with a play style, **When** the player exports it to a character file and imports that file, **Then** the play style is unchanged.
3. **Given** a character without a play style, **When** the player enters edit mode, **Then** they can write one.

---

### Edge Cases

- **No play style returned:** generation still succeeds, and the sheet shows no Play Style section outside edit mode.
- **Characters saved before this change:** they load as before, with no empty section or error.
- **Longer text than requested:** the full text is readable and does not break the sheet's layout.
- **Level-up that needs a choice:** no play style is produced until the player answers and the level-up is applied.
- **Manual changes to the build:** editing features, spells or attacks by hand does not rewrite the play style. The player can edit it.
- **Player-edited play style, then a level-up:** the new suggestion replaces the edited text.

## Requirements *(mandatory)*

### Functional Requirements

**Producing the suggestion**

- **FR-001**: The system MUST ask the AI for a suggested play style with every new character.
- **FR-002**: The play style MUST cover the character's combat role, what to do on a typical turn in combat, and their strengths outside combat.
- **FR-003**: The AI MUST be instructed to base the play style on the character it just built, to name only abilities that character has, and to follow any way of playing the player asked for.
- **FR-004**: The AI MUST be instructed to keep the play style to 120 words or fewer.
- **FR-005**: The play style MUST arrive with the character, without an additional AI request.
- **FR-006**: The system MUST NOT fail generation or a level-up because the play style is missing or empty.

**Showing it**

- **FR-007**: The sheet MUST show the play style in a section labelled "Play Style" at the top of the tab that is open when the sheet first appears.
- **FR-008**: The system MUST hide the section when there is no play style and the sheet is not in edit mode.

**Level-ups**

- **FR-009**: The system MUST ask the AI for an updated play style with every level-up, and MUST replace the old one when a new one is returned.
- **FR-010**: The system MUST keep the existing play style when a level-up returns none.

**Editing and saving**

- **FR-011**: Players MUST be able to add, change and clear the play style in edit mode.
- **FR-012**: The play style MUST be included in exported character files and restored on import.
- **FR-013**: Characters saved without a play style MUST continue to load, display and level up.

### Key Entities

- **Play style**: a short piece of advice on how to play one character's current build. Each character has at most one, and it may be absent.
- **Character**: the full sheet a player sees and saves. It gains the play style; everything else is unchanged.
- **Level-up change set**: the changes returned for a level-up. It can now carry a new play style.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least 95% of newly generated characters, in a sample of 20 covering martial, caster and multiclass builds, open with a play style.
- **SC-002**: In that sample, at least 90% of play styles name only abilities that are on the character's sheet.
- **SC-003**: Players can read the play style as soon as a new sheet opens, with 0 clicks.
- **SC-004**: At least 90% of play styles in the sample are 120 words or fewer.
- **SC-005**: Generating a character still takes exactly 1 AI request, and median generation time rises by no more than 10% on the same prompts and AI models.
- **SC-006**: 100% of existing saved characters used in testing load and level up without errors.

## Assumptions

- "Play style" means practical advice on using the build in the game. How to roleplay the character is already covered by the personality traits, ideals, bonds and flaws.
- The request leaves the location open. The top of the tab shown first was chosen because the advice is most useful beside the character's attacks and actions.
- One suggestion per character is enough. Offering several to choose from is out of scope.
- A button to generate a play style for an existing character without levelling up is out of scope.
- Adding the play style to the PDF export is out of scope, because the official sheets have no field for it.
- The one-request generation and level-up change sets from feature 004 are in place, and this feature builds on them.
