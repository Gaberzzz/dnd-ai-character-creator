# Feature Specification: Mobile-Friendly UI

**Feature Branch**: `claude/optimistic-mayer-nvguk8`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "help me brainstorm how to make the UI/UX mobile friendly"

## Current Experience

Measured on 2026-12-27 with a level 3 ranger, on an emulated 390-pixel-wide phone and a 768-pixel-wide tablet:

- The character sheet is about 1,094 pixels wide on both. On the phone, its four side-by-side columns overlap and can't be read.
- Hit points, armor class and initiative sit wholly or partly off the right edge of the phone screen, as do the Inventory, Features and Background tabs.
- All 26 dice buttons on that sheet are invisible on touch screens, because they appear only when a mouse hovers over them. The six ability-check buttons stay invisible on desktop too.
- 37 of the sheet's 47 usable controls are smaller than a comfortable touch size (44 pixels), and 19 are smaller than 24 pixels. Read-only checkboxes aren't counted.
- Some information, such as when a bonus damage feature applies, is shown only by hovering.
- Reloading the page loses the character, including changes to hit points and spell slots.
- The generator page fits the phone screen, but its two main buttons are cramped side by side.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the character sheet on a phone (Priority: P1)

A player opens their character on a phone at the game table. The sheet fits the screen, and they reach every part of it by scrolling down or switching sections, never by zooming or scrolling the page sideways.

**Why this priority**: The sheet is unreadable on a phone today. Nothing else in this feature is useful until it can be read.

**Independent Test**: Open a level 5 spellcaster on a 360-pixel-wide phone. Find armor class, the Stealth bonus, a spell's description, the equipment list and the character's bonds without zooming.

**Acceptance Scenarios**:

1. **Given** a character open on a phone held upright, **When** the player views any section, **Then** no text or control is cut off, overlapped or outside the screen's width.
2. **Given** a character open on a phone, **When** the sheet first appears, **Then** the character's name, current and maximum hit points, armor class and initiative are visible without scrolling.
3. **Given** the player has scrolled down a long section, **When** they want another section, **Then** they can switch to it without scrolling back to the top.
4. **Given** a character open on a desktop screen, **When** the player views the sheet, **Then** its sections are arranged as they are today.

---

### User Story 2 - Roll dice by touch (Priority: P1)

On their turn, a player taps to roll an attack, a save, a skill or initiative and sees the result at once, whatever section they are in.

**Why this priority**: Rolling is the most frequent action in play, and every roll button is invisible on touch screens today.

**Independent Test**: On a phone, roll initiative, one ability check, one saving throw, one skill, one weapon attack and its damage. Confirm each control was visible beforehand and each result was seen without leaving the section.

**Acceptance Scenarios**:

1. **Given** a sheet on a touch screen, **When** the player looks at anything that can be rolled, **Then** it is visibly marked as rollable without being touched first.
2. **Given** the player is in any section, **When** they roll, **Then** the roll's name, total and breakdown appear on screen without a section change or scrolling.
3. **Given** several rolls have been made, **When** the player opens the roll history, **Then** they see their own and shared rolls, and can make a custom roll such as "2d6+3".
4. **Given** a sheet on a desktop, **When** the player looks at an ability check, **Then** its roll control can be seen and used.

---

### User Story 3 - Track hit points and resources during combat (Priority: P2)

A player takes damage, heals, gains temporary hit points, spends a spell slot or a hit die, and takes a long rest, one-handed on a phone.

**Why this priority**: These are the next most frequent actions at the table, and hit points are off-screen today.

**Independent Test**: On a phone, apply 7 damage, heal 3, set 5 temporary hit points, spend one spell slot and take a long rest. Confirm each value is right.

**Acceptance Scenarios**:

1. **Given** any section of the sheet, **When** the player wants to change hit points, **Then** they can do so without scrolling back to the top.
2. **Given** the player taps a field that takes only whole numbers, **When** the on-screen keyboard opens, **Then** it is a number keyboard and the field stays visible above it.
3. **Given** the player taps long rest, **When** the action would restore hit points and hit dice, **Then** they are asked to confirm first, because an accidental tap can't be undone.

---

### User Story 4 - Generate or import a character on a phone (Priority: P2)

A player describes a character on their phone, answers any follow-up question, and lands on the finished sheet. They can also import a saved character file.

**Why this priority**: This page already works on a phone, so it needs polish rather than repair.

**Independent Test**: On a phone, generate a character from a prompt that triggers a follow-up question, then go back and import a saved file.

**Acceptance Scenarios**:

1. **Given** the generator page on a phone, **When** it opens, **Then** the generate and import buttons are full-width, one above the other, with generate first.
2. **Given** a character is being generated, **When** the player waits, **Then** they can see that work is in progress without scrolling.

---

### User Story 5 - Keep the character after a reload (Priority: P2)

A player switches to another app mid-session. When they return, the phone has reloaded the page, and their character is still there with the hit points and spell slots they had.

**Why this priority**: Phones often reload pages left in the background, and today that loses the whole character. The sheet is usable without this, but not safe to rely on in play.

**Independent Test**: On a phone, open a character, apply damage, spend a spell slot, then reload. Confirm the sheet returns with both changes.

**Acceptance Scenarios**:

1. **Given** a character with changed hit points and spell slots, **When** the page reloads, **Then** the sheet reopens with those values.
2. **Given** edits that haven't been saved, **When** the page reloads, **Then** the character returns as it was before those edits, with changes made in play kept.
3. **Given** the player went back to the generator, **When** they want their last character again, **Then** they can reopen it from there.
4. **Given** a restored character, **When** the player generates or imports another, **Then** the new one becomes the character that is restored.

---

### User Story 6 - Edit and export on a phone (Priority: P3)

A player edits any part of the sheet and exports it from a phone. Occasional actions (edit, export, import, choice of PDF edition) no longer compete for space with what is needed in play.

**Why this priority**: Editing and exporting are less frequent, and players can use a computer for them meanwhile.

**Independent Test**: On a phone, change the character's name, add a weapon, add a spell, save, and export both file types.

**Acceptance Scenarios**:

1. **Given** edit mode on a phone, **When** the player edits any field editable on desktop, **Then** the field fits the screen and is labelled.
2. **Given** edit mode on a phone, **When** the player has scrolled anywhere, **Then** save and cancel are still reachable without scrolling.
3. **Given** the sheet on a phone, **When** the player looks for export and import, **Then** each action is labelled so that the two can be told apart.

### Edge Cases

- A very long character name, or three or more classes, wraps or shortens without pushing hit points or controls off screen.
- A high-level caster with 40 or more spells can still reach any spell level quickly.
- On the narrowest supported phone (320 pixels wide), the sheet remains readable and usable.
- When the phone is rotated, the player keeps their section, unsaved edits and typed text.
- When the player has enlarged their text to 200%, content wraps instead of overlapping.
- When two rolls happen in quick succession, the newer result is shown and both are in the history.
- If the app is open in two tabs, the character changed most recently is the one restored.
- When the device blocks or clears stored data, the app opens on the generator page as it does today.
- Fixed controls don't cover content or sit under the phone's notch or home indicator.
- Tablets get a layout that fits their width, not the overflowing desktop one.
- A laptop with a touch screen shows roll controls without needing a mouse.

## Requirements *(mandatory)*

### Functional Requirements

**Layout and navigation**

- **FR-001**: Every page a player uses MUST fit screens from 320 pixels wide upward with no sideways page scrolling.
- **FR-002**: On phones, the sheet MUST present its content in a single column, divided into sections: abilities, saves and skills; actions; spells; inventory; features; background; and roll history.
- **FR-003**: On phones, players MUST be able to move between sections with a bar fixed to the bottom of the screen, holding Stats, Actions, Spells, Rolls and More. Stats holds abilities, saves and skills; Rolls holds the roll history; More leads to Inventory, Features and Background. The bar MUST show which section is open.
- **FR-004**: On phones, current and maximum hit points and armor class MUST stay visible while the player scrolls or changes section.
- **FR-005**: On tablets, the sheet MUST use the available width without clipping or overlapping content.
- **FR-006**: On desktop screens, the sheet MUST keep its current arrangement of sections.

**Touch**

- **FR-007**: No action or information may depend on hovering. Anything shown only on hover today MUST be reachable by touch.
- **FR-008**: Roll controls MUST be visible at all times on touch screens, and ability-check roll controls MUST also be reachable on desktop.
- **FR-009**: On touch screens, every control MUST have a touch area of at least 44 by 44 pixels.
- **FR-010**: Focusing a text field MUST NOT cause the page to zoom.
- **FR-011**: Fields that take only whole numbers MUST open a number keyboard.

**Play**

- **FR-012**: On phones and tablets, each roll MUST show its name, total and breakdown over the current section. The result MUST be dismissible and MUST NOT block further rolls.
- **FR-013**: Players MUST be able to apply damage, healing and temporary hit points from any section on a phone.
- **FR-014**: Long rest and clearing the roll history MUST ask for confirmation.
- **FR-015**: If the page is reloaded or the phone closes it in the background, the last open character MUST be restored on that device with its latest saved state, including hit points, temporary hit points, hit dice, spell slots and other tracked resources. This applies on every screen size.

- **FR-020**: Only the last open character is kept. Opening, generating or importing another MUST replace it, and going back to the generator MUST NOT erase it: the player MUST be able to reopen it from there.
- **FR-021**: If the stored character can't be read or can't be stored, the app MUST still open and work as it does today, and MUST tell the player.

**Editing and other actions**

- **FR-016**: Every field and action available on desktop MUST also be available on phones.
- **FR-017**: On phones, edit, export, import and PDF edition choice MUST be grouped behind one labelled control, separate from the actions used in play.
- **FR-018**: In edit mode on phones, save and cancel MUST stay reachable at any scroll position.
- **FR-019**: On phones, the generator page MUST stack its main buttons at full width, with generate first.

### Key Entities

- **Character**: The existing character record. This feature doesn't change its contents or the format of exported files.
- **Roll**: The existing roll record (name, total, breakdown, time, who rolled). This feature changes only how it is shown.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At widths of 320, 360, 390, 768 and 1,024 pixels, every section, in both view and edit mode, has no sideways page scrolling and no clipped or overlapping content.
- **SC-002**: All roll controls (26 of 26 on the measured sheet) are visible on a touch screen, up from 0.
- **SC-003**: On touch screens, no control has a touch area smaller than 44 by 44 pixels, down from 37 of 47 on the measured phone sheet. Read-only controls aren't counted.
- **SC-004**: From any section on a phone, a player can roll any skill, save or attack in at most 3 taps, plus scrolling.
- **SC-005**: From any section on a phone, a player can apply damage in at most 3 taps, plus typing the amount.
- **SC-006**: In a trial with 5 players using their own phones, at least 4 find their armor class, roll an attack and apply damage without help.
- **SC-007**: Every task that can be completed on desktop can be completed on a phone.
- **SC-008**: In 20 reloads made at least 1 second after a change in play, the character is restored with that change all 20 times.

## Assumptions

- The phone sheet is mainly for playing at the table. Creating and editing characters come second, but nothing is removed.
- Phones are screens under 640 pixels wide, tablets are 640 to 1,279, and desktop is 1,280 and up.
- Current versions of Safari on iPhone and Chrome on Android are supported.
- The dark orange-and-gray look stays. This is a layout and interaction change, not a rebrand.
- It remains a website. A store app, installing to the home screen and offline use are out of scope.
- A list of several saved characters is out of scope. Players keep others by exporting them.
- The roll history is not restored after a reload. The character is stored only on the player's device.
- Accounts and syncing between devices are out of scope.
- The Owlbear Rodeo extension and the internal form-field extractor page are out of scope.
- Shared rolls keep working as they do today.
