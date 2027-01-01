# Feature Specification: Casting Spells

**Feature Branch**: `claude/speckit-specify-phase-4-5dd229`

**Created**: 2027-01-01

**Status**: Draft

**Input**: User description: "phase 4" (phase 4 of `docs/play-experience-roadmap.md`: casting a spell is one action, in which the player chooses the slot, spends it, rolls, and tracks concentration)

## Current Experience

From the play review behind the roadmap, and from reading the code after phase 3 was merged (2027-01-01):

- **Rolling and spending are separate.** The player rolls in the spell's row and counts the slot somewhere else.
- **Slots read backwards.** "0/4" means that none are used, but looks like none are left. Sorcery points read the same way, while hit dice show what remains.
- **Nothing tracks concentration.** The player has to remember the spell, and the save when they are hit.
- **A higher slot changes nothing.** Damage is always what the spell does at its own level.
- **Many damage spells offer no roll.** The sheet has a short list of spells it knows how to roll. Others, such as Inflict Wounds, Moonbeam and Cone of Cold, show their damage but have no button for it.
- **Some healing rolls are guesses.** The sheet takes the first dice in the description of any spell that mentions healing. Vampiric Touch offers 3d6 plus a modifier as healing, but those dice are its damage.

## Clarifications

### Session 2027-01-01

- Q: How should the sheet get the bigger dice for a higher slot on characters saved before this feature? → A: Read them from the "At Higher Levels" text when it states one clear increase per slot level. Otherwise show the text and a note.
- Q: Should conditions that end concentration under the rules end it on the sheet? → A: No. The sheet reminds the player and offers to end it with one tap.
- Q: Should the concentration save DC stop at 30? → A: Yes, as in the 2024 rules.
- Q: Should this phase fix cantrips that keep their old damage after a level-up? → A: Yes, including on characters already saved.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cast a spell with a slot (Priority: P1)

On their turn, the player opens a spell, chooses Cast and picks a slot. The slot is spent, and the sheet offers the spell's rolls.

**Why this priority**: It is the heart of the phase. Every spellcaster does this in most turns, and forgetting to count the slot is the most common mistake.

**Independent Test**: With a character who has 1st- and 2nd-level slots, cast a 1st-level spell with each, then cast until no slot is left. Check the slots and the offered rolls each time.

**Acceptance Scenarios**:

1. **Given** slots left at 1st and 2nd level, **When** the player casts a 1st-level spell with a 2nd-level slot, **Then** one 2nd-level slot is spent and no 1st-level slot is.
2. **Given** a 2nd-level spell, **When** the player chooses Cast, **Then** only slots of 2nd level or higher can be chosen, each with how many are left.
3. **Given** a Warlock/Wizard with a 3rd-level pact slot and 1st-level slots left, **When** the player casts a 1st-level spell, **Then** both kinds are offered and named, and only the chosen one is spent.
4. **Given** no slot of the spell's level or higher is left, **When** the player chooses Cast, **Then** no slot can be chosen, and the sheet says why, such as "No slots of 3rd level or higher left".
5. **Given** a cantrip, **When** the player casts it, **Then** no slot is asked for or spent.
6. **Given** a spell with an attack roll, **When** it is cast, **Then** its attack and damage rolls are offered, and follow the advantage setting and the Crit switch as they do today.
7. **Given** a spell without any roll, such as Shield, **When** it is cast, **Then** the slot is spent, and the sheet confirms the cast.
8. **Given** a spell cast by mistake, **When** the player undoes it once, **Then** the slot is back, and concentration is as it was before.

---

### User Story 2 - See what is left (Priority: P1)

The player glances at their spell slots and sees how many they can still use.

**Why this priority**: The current numbers can be read as the opposite of the truth. It is small, and every other story relies on it.

**Independent Test**: Open a fresh level 5 Paladin and a Sorcerer, spend and restore slots and points, and read the numbers.

**Acceptance Scenarios**:

1. **Given** a fresh level 5 Paladin, **When** the player looks at the slots, **Then** the sheet says that 4 of 4 first-level slots are left.
2. **Given** the same Paladin, **When** one slot is spent, **Then** it says 3 of 4 are left, and the markers show three available and one spent.
3. **Given** a level 5 Sorcerer who has spent 2 points, **When** the player looks at the sorcery points, **Then** the sheet says 3 of 5 are left.
4. **Given** a character saved before this feature with 1 of 4 slots used, **When** it is opened, **Then** the sheet says 3 of 4 are left.

---

### User Story 3 - Keep track of concentration (Priority: P1)

The player casts Bless. The sheet shows that they are concentrating on it. When they are hit, it asks for the save with the right DC.

**Why this priority**: Concentration is the rule most often forgotten at the table, and the DC has to be worked out again after every hit.

**Independent Test**: Cast a concentration spell, take hits of 5, 30 and enough to drop to 0 HP, and check the status and the DC after each. Then cast a second concentration spell.

**Acceptance Scenarios**:

1. **Given** no concentration, **When** the player casts Bless, **Then** the sheet shows "Concentrating: Bless" with the character's status, in every section.
2. **Given** concentration on Bless, **When** the player starts to cast Hold Person, **Then** the sheet warns, before anything is spent, that Bless will end. Going ahead replaces Bless with Hold Person, and backing out changes nothing.
3. **Given** concentration, **When** 30 damage is applied, **Then** the sheet asks for a DC 15 Constitution save.
4. **Given** concentration, **When** 5 damage is applied, **Then** it asks for a DC 10 Constitution save.
5. **Given** a requested save, **When** the player rolls it and the total is at least the DC, **Then** the request goes away and concentration stays.
6. **Given** a requested save, **When** the total is below the DC, **Then** concentration ends, and the sheet says which spell ended.
7. **Given** concentration, **When** damage takes the character to 0 HP, **Then** concentration ends without a save, and the sheet says so.
8. **Given** concentration on Bless, **When** the player ends it by hand, or switches on Stunned and accepts the offer to end it, **Then** concentration ends and nothing else changes.
9. **Given** concentration and some spent slots, **When** the page is reloaded, **Then** both are as they were.
10. **Given** a hit that ended concentration, **When** the hit is undone, **Then** the character is concentrating on the same spell again.

---

### User Story 4 - Get the right dice for the slot (Priority: P2)

The player casts Fireball with a 5th-level slot and is offered 10d6, not 8d6.

**Why this priority**: It saves a lookup and a mistake, but the player can read the "At Higher Levels" text until it exists.

**Independent Test**: Cast spells with known and unknown growth at each slot level, and compare the offered dice with the rules.

**Acceptance Scenarios**:

1. **Given** Fireball, **When** it is cast with a 5th-level slot, **Then** the damage roll is 10d6 fire.
2. **Given** Cure Wounds and a spellcasting modifier of +3, **When** it is cast with a 2nd-level slot, **Then** the healing roll is 2d8+3.
3. **Given** a spell whose growth the app doesn't know, **When** it is cast with a higher slot, **Then** the sheet shows its "At Higher Levels" text, says that the offered roll is for the spell's own level, and doesn't make up dice.
4. **Given** Magic Missile or Scorching Ray, which grow by adding darts or rays, **When** it is cast with a higher slot, **Then** the sheet doesn't show bigger dice for a single dart or ray, and shows the "At Higher Levels" text.
5. **Given** a character generated before this feature, whose Fireball text says "the damage increases by 1d6 for each slot level above 3rd", **When** it is cast with a 4th-level slot, **Then** the damage roll is 9d6 fire.
6. **Given** a level 5 character who learned Fire Bolt at level 1 and still has 1d10 saved, **When** they cast it, **Then** the damage roll is 2d10 fire.

---

### User Story 5 - Cast without a slot (Priority: P2)

The player casts Detect Magic as a ritual, or a spell from a wand, and keeps their slots.

**Why this priority**: Both are common, but can be handled today by not counting a slot.

**Independent Test**: Cast a ritual spell as a ritual, and a leveled spell with the "no slot" choice, with and without slots left.

**Acceptance Scenarios**:

1. **Given** a ritual spell, **When** the player casts it as a ritual, **Then** no slot is spent, and the sheet reminds them that it takes 10 minutes longer.
2. **Given** a spell that isn't a ritual, **When** the player chooses Cast, **Then** no ritual choice is offered.
3. **Given** a leveled spell, **When** the player casts it with the "no slot" choice, **Then** no slot is spent, and the rolls are for the spell's own level.
4. **Given** no slots left, **When** the player chooses Cast, **Then** the ritual choice (for rituals) and the "no slot" choice still work.
5. **Given** a concentration spell, **When** it is cast as a ritual or with no slot, **Then** concentration is tracked as with a slot.

---

### User Story 6 - Know which save to call for (Priority: P3)

The player tells the DM "Dexterity save, DC 15" straight from the sheet.

**Why this priority**: The ability is usually in the spell's text, so this only saves reading.

**Independent Test**: Look at save spells with a known and an unknown ability, before and after the character's save DC changes.

**Acceptance Scenarios**:

1. **Given** Fireball and a spell save DC of 15, **When** the player looks at it or casts it, **Then** it says "DEX save, DC 15".
2. **Given** a save spell whose ability isn't known, **When** the player looks at it, **Then** it shows the DC alone and doesn't guess.
3. **Given** the character's spell save DC has risen from 14 to 15 since the spell was added, **When** the player looks at the spell, **Then** it shows 15.

### Edge Cases

**Casting**

- **Spell level that is missing or can't be read**: the sheet says so and offers only the "no slot" choice, because it can't tell which slots fit.
- **Spell without a class that gives slots**, such as from a feat or a race: the "no slot" choice works, and the sheet says that the character has no slots.
- **The player backs out before choosing a slot**: nothing is spent and nothing changes.
- **Two quick taps on the same choice**: one cast and one slot.
- **A cast that rolled badly or was countered**: the slot stays spent. The player can restore it by hand or undo.
- **A spell that is rolled again on later turns**, such as Moonbeam: the rolls can be made again without casting. While the character concentrates on it, they stay at the level it was cast with.
- **Casting at 0 HP**: the sheet doesn't block it, but it doesn't start concentration.
- **The same spell twice in the list**: each one can be cast.
- **Cantrips that grow by adding beams**, such as Eldritch Blast: the dice for one beam stay the same, and the sheet shows the text on growth.
- **A damage formula that can't be read**: the cast still counts, and the sheet explains the problem as it does today.

**Concentration**

- **Casting the same concentration spell again**: the sheet warns as for any other, and the new cast replaces the old one.
- **Damage fully absorbed by temporary HP**: it still asks for a save, and the whole amount counts for the DC.
- **Several hits before rolling**: each hit asks for its own save, with its own DC. If one fails, the rest go away.
- **The save was rolled at the table, or the DM rules otherwise**: the player can mark the save as passed or failed by hand.
- **A single hit of 62 or more**: the DC stays at 30.
- **Damage that kills outright**: concentration ends, as at 0 HP.
- **Undoing the hit**: its save request goes away too.
- **HP changed in Edit mode**: this asks for no save. If saving leaves the character at 0 HP, concentration ends.
- **Conditions that end concentration**, such as Stunned: the sheet reminds the player and offers to end it, but doesn't end it by itself. Ignoring the reminder changes nothing.
- **A long rest**: concentration ends. Undoing the rest brings it back.
- **The spell is renamed or deleted in Edit mode, or removed by a level-up**: the status keeps showing the name it was cast with until concentration ends.
- **A Constitution save bonus that can't be read**: no save is rolled, and the player can mark the result by hand.

**Display**

- **A long spell name, a dying character and several conditions at once** on a narrow phone: nothing overflows, and HP, AC and initiative stay visible.
- **More slots used than the character has**, for example after an edit to the level: the sheet says 0 are left, never a negative number.

## Requirements *(mandatory)*

### Functional Requirements

**Casting**

- **FR-001**: Every spell and cantrip MUST have a Cast action, wherever it is listed on the sheet.
- **FR-002**: Casting a leveled spell MUST let the player choose any slot of the spell's level or higher that is left, including Pact Magic slots, and show how many of each are left.
- **FR-003**: Casting with a slot MUST spend exactly one slot of the chosen kind, in the same step. Cantrips MUST NOT ask for or spend a slot.
- **FR-004**: When no slot is high enough, the sheet MUST say why and MUST NOT let the spell be cast with a slot.
- **FR-005**: Leveled spells MUST have a "no slot" choice, and spells marked as rituals MUST also have a ritual choice. Neither spends a slot.
- **FR-006**: The ritual choice MUST remind the player that it takes 10 minutes longer.
- **FR-007**: After a cast, the sheet MUST confirm the spell and how it was cast, and offer every attack, damage and healing roll that it knows for the spell. The player decides which to roll.
- **FR-008**: Players MUST still be able to roll a spell without casting it, and to change slots by hand.

**Rolls**

- **FR-009**: When the app knows how a spell's damage or healing grows, the offered rolls MUST match the chosen slot's level. It knows this when the spell has amounts for each slot, or when its "At Higher Levels" text states one clear increase for each slot level. This MUST also work for characters saved before this feature and spells typed by hand.
- **FR-010**: When the app doesn't know how a spell grows, and the slot is above the spell's level, the sheet MUST show the "At Higher Levels" text if there is one, and say that the roll is for the spell's own level.
- **FR-011**: Cantrip damage MUST match the character's total level when the app knows how the cantrip grows, whenever it was learned and also on characters saved before this feature. When it doesn't, the sheet MUST show the cantrip's text on growth, if there is one, and say that the roll may be too low. Saved damage that isn't one of the cantrip's standard amounts, such as 1d10+4, was typed by hand and MUST be kept.
- **FR-012**: The sheet MUST offer a damage roll for every spell with readable damage, also when it doesn't know whether the spell uses an attack roll or a save.
- **FR-013**: The sheet MUST offer a healing roll only when it knows that the amount is healing. It MUST NOT offer a spell's damage dice, or other dice from its description, as healing.
- **FR-014**: Save spells MUST show the ability, when known, with the character's current spell save DC.
- **FR-015**: Rolls made after a cast MUST appear in the pop-up, roll history and shared rolls like today's spell rolls, and follow the advantage setting and the Crit switch.

**Concentration**

- **FR-016**: Casting a concentration spell MUST make it the one that the character concentrates on. There MUST never be more than one.
- **FR-017**: The concentration spell MUST be shown by name with the character's status, in every section.
- **FR-018**: Casting a concentration spell while concentrating MUST warn, before anything is spent, which spell will end, and let the player back out.
- **FR-019**: Each time damage is applied to a concentrating character who stays above 0 HP, the sheet MUST ask for a Constitution save and show the DC: 10 or half the damage rounded down, whichever is higher, and at most 30. Damage counts before temporary HP is taken off.
- **FR-020**: A requested save MUST take one tap to roll, use the character's Constitution save bonus, and follow the advantage setting.
- **FR-021**: A total below the DC MUST end concentration. A total equal to or above it MUST keep it. Players MUST also be able to mark the save as passed or failed by hand.
- **FR-022**: Dropping to 0 HP, dying outright and a long rest MUST end concentration without a save. The long rest confirmation MUST say so when it applies.
- **FR-023**: Players MUST be able to end concentration by hand at any time. Switching on Incapacitated, Paralyzed, Petrified, Stunned or Unconscious while concentrating MUST say that it ends concentration under the rules and offer to end it with one tap, but MUST NOT end it automatically.

**What is left**

- **FR-024**: Spell slots, Pact Magic slots and sorcery points MUST show how many are left out of the total, in numbers, markers and what screen readers say.
- **FR-025**: The controls that spend and restore slots and points MUST say which of the two they do.

**General**

- **FR-026**: One undo MUST take back a whole cast: the slot and the change in concentration. Ending concentration, by hand, by a failed save, by damage or by a rest, MUST be undoable too. Rolls stay in the history.
- **FR-027**: Everything here MUST work outside Edit mode and be saved at once. Canceling an edit MUST NOT take it back.
- **FR-028**: The concentration spell, the level it was cast with, spent slots and unanswered saves MUST survive a reload and a JSON export and import. Concentration and spent slots MUST survive a level-up.
- **FR-029**: Characters saved before this feature MUST open with the same slots and points spent, and no concentration. An imported concentration that can't be read MUST be ignored, and the rest of the character loads.
- **FR-030**: Casts, warnings, requested saves, and the start and end of concentration MUST be announced by screen readers and MUST NOT rely on color alone.
- **FR-031**: Nothing here may overflow at 360 pixels wide, and every new touch target MUST be at least 44×44 pixels. HP, AC and initiative MUST stay pinned on phones and tablets.
- **FR-032**: Divine Smite and Eldritch Smite MUST keep working as they do today.
- **FR-033**: Both PDFs MUST NOT change, except that cantrip damage matches the sheet (FR-011).

### Key Entities

- **Spell**: a spell or cantrip on the character, with its level, whether it needs concentration, whether it is a ritual, its save ability, its damage or healing, and how those grow with the slot, where known.
- **Spell slot**: one use at a level. Ordinary slots and Pact Magic slots are counted apart.
- **Cast**: one use of a spell, with the way it was cast (a slot, as a ritual, without a slot, or as a cantrip) and its level.
- **Concentration**: the one spell that the character is concentrating on and the level it was cast with, or none.
- **Requested save**: a Constitution save that the player still has to make, with the damage that caused it and its DC.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From an open spell, a player casts a leveled spell and makes its first roll in at most three taps on a phone, with the slot counted.
- **SC-002**: For every spell level and every mix of ordinary and Pact Magic slots tested, a cast spends exactly the slot that the player chose, and never one that is too low or used up.
- **SC-003**: The save DC is correct for every damage amount from 1 to 100.
- **SC-004**: For every test spell with known growth, the offered dice are right at every slot level up to 9th, and for every such cantrip at character levels 1, 5, 11 and 17. For every one without, the player sees a note instead of changed dice.
- **SC-005**: No test spell offers its damage dice as healing, and every one with readable damage offers a damage roll.
- **SC-006**: Shown a fresh and a partly used character, a person can say how many slots are left without explanation.
- **SC-007**: At 375×667 pixels, the concentration spell and a requested save are visible without scrolling, in every section.
- **SC-008**: After one undo of any cast or end of concentration, the character is identical to the one before it.
- **SC-009**: Every character saved before this feature opens with no error and the same slots and points left.

## Assumptions

- The roadmap's suggested answers to its open questions are used: showing the text is enough for spells without data for higher slots, and there is a "no slot" choice for magic items and features.
- Healing and damage amounts come from the D&D 5e SRD data that the app uses today, which follows the 2014 rules.
- The concentration DC stops at 30, by the 2024 rules, which the roadmap doesn't mention.
- The player enters each hit separately, so that each gets its own save. One amount entered for several hits counts as one.
- Features that help concentration, such as War Caster, are handled with the advantage setting, or by marking the save by hand.
- A spell counts as a concentration spell or a ritual when it is marked as one on the sheet. Any character may cast a ritual spell as a ritual, because the sheet doesn't check the class feature.
- Healing and damage from a spell aren't applied to this character's HP. Most targets are someone else.
- The sheet doesn't track how long a spell lasts.
- This builds on phase 1 (`specs/008-correct-roll-numbers`), phase 2 (`specs/009-advantage-crits-easy-rolling`) and phase 3 (`specs/010-zero-hp-status`), all merged by 2027-01-01.

**Out of scope**: choosing prepared spells, a spell browser, Metamagic, counting material components, turning slots into sorcery points, rolling every dart, ray or beam at once, ending concentration automatically from conditions, spell timers, recovering slots on a short rest (phase 5), and any other PDF change.
