# Feature Specification: Faster Character Generation

**Feature Branch**: `claude/dnd-character-gen-optimization-3e1a89`

**Created**: 2026-12-26

**Status**: Draft

**Input**: User description: "fixes 1 - 5" — the top five recommendations from the character-generation performance analysis:

1. Generate a new character in a single AI request instead of a multi-round lookup loop.
2. Make the AI write less: the app derives every number it can calculate itself and fills in spell details from reference data.
3. Level-ups return only what changed, not the whole character.
4. Remove the extra web-search lookup whose result is thrown away.
5. Reduce how much the AI "thinks" before answering.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Generate a new character quickly (Priority: P1)

A player types a description such as "a level 5 half-elf ranger who hunts undead" and presses Generate. Today they wait through several AI requests made one after another before the sheet appears. After this change, the app makes one AI request, and the finished sheet appears much sooner with the same contents a player expects: identity, abilities, skills, saves, combat stats, features, equipment, attacks and spells.

**Why this priority**: Generating a new character is the app's main action and the slowest one. Cutting the number of AI requests and the size of each answer gives the largest saving.

**Independent Test**: Generate characters from a fixed set of prompts (single-class caster, single-class martial, multiclass caster). Count the AI requests and time each run against the current version.

**Acceptance Scenarios**:

1. **Given** a player on the generator page, **When** they submit a new-character prompt, **Then** the app makes exactly one AI request for that character and shows a complete sheet.
2. **Given** a prompt naming two classes (e.g. "Cleric 1/Sorcerer 1"), **When** the character is generated, **Then** the sheet shows both classes with their own levels, as it does today.
3. **Given** a generated character, **When** the sheet opens, **Then** every ability modifier, skill value, saving throw, initiative and proficiency bonus is consistent with the character's ability scores, proficiencies and level.

---

### User Story 2 - Correct spell details without the AI writing them out (Priority: P1)

A player generates a spellcaster. The AI chooses which cantrips and spells the character knows, by name. The app fills in each spell's level, school, casting time, range, components, duration, concentration, ritual flag, description and higher-level text from official reference data.

**Why this priority**: Full spell write-ups are the largest part of the AI's answer. Taking them out cuts generation time sharply, and the details become accurate instead of AI-written.

**Independent Test**: Generate a level 5 wizard. Confirm every listed spell shows complete details that match the reference source, and that the AI's answer contained spell names only.

**Acceptance Scenarios**:

1. **Given** the AI picks a spell that exists in the reference data, **When** the sheet opens, **Then** that spell shows the reference data's details.
2. **Given** the AI picks a spell name the reference data does not know (homebrew or a misspelling), **When** the sheet opens, **Then** the spell still appears by name with whatever details the AI supplied, or empty details, and generation does not fail.
3. **Given** the reference data cannot be reached, **When** a caster is generated, **Then** the character is still shown, with spell names and any details the AI supplied.

---

### User Story 3 - Fast level-ups (Priority: P2)

A player with an existing character presses Level Up and asks for "1 level of rogue". The AI returns only what changes (new level, hit points, new features, new spells, new subclass), and the app merges that into the existing character. Choice prompts (subclass, feat or ability increase, new spells) work as they do today.

**Why this priority**: Level-ups currently cost as much as generating a whole new character, even though only a few fields change.

**Independent Test**: Level up a saved level 2 rogue to level 3. Confirm the subclass question appears, that answering it produces a level 3 sheet, and that every field that should not change (name, backstory, equipment, other spells) is unchanged.

**Acceptance Scenarios**:

1. **Given** an existing character, **When** a level-up is applied, **Then** fields the level-up does not touch are identical to before.
2. **Given** a level-up that grants a subclass and no choice in the prompt, **When** it is submitted, **Then** the player is asked to pick from the official subclass list, and their answer is applied.
3. **Given** a level-up, **When** it completes, **Then** derived numbers (modifiers, skills, saves, proficiency bonus, spell save DC, spell attack bonus) are recalculated for the new level.

---

### User Story 4 - No wasted lookups (Priority: P3)

When the AI names an item, feat or spell that the reference data doesn't recognize, the app no longer makes an extra AI request to "search the web" for it. That request currently adds delay and its answer is never used.

**Why this priority**: It is a small, safe change. It only saves time when a name doesn't match, but then it can save a whole extra request.

**Independent Test**: Trigger a lookup for an unknown name and confirm no additional AI request is made.

**Acceptance Scenarios**:

1. **Given** a lookup for a name the reference data doesn't contain, **When** it runs, **Then** it reports "not found" without making another AI request.

---

### Edge Cases

- **Malformed answer:** the AI's answer is truncated or is not valid character data. The player sees a clear error and can retry, as today; nothing half-built is shown as a finished sheet.
- **AI doesn't support the lower-thinking setting:** the app does not fail because of it. It falls back to the model's default behavior.
- **Unsupported structured-answer mode:** if a fallback model can't return strictly structured answers, the existing parsing that tolerates loose formatting still applies.
- **Hand-set values the app can't derive:** values like armor class or hit points depend on equipment and choices, so they are still taken from the AI rather than recalculated.
- **Bonus sources:** a skill or save that has a bonus beyond proficiency (e.g. Expertise or Jack of All Trades) keeps that bonus after recalculation, wherever the character data already records it.
- **Level-up removes or replaces something** (e.g. swapping a known spell): the change set can express removals as well as additions.
- **Imported characters:** characters saved before this change still load and level up correctly.

## Requirements *(mandatory)*

### Functional Requirements

**New character generation**

- **FR-001**: The system MUST produce a new character with a single AI request, with no follow-up rounds for looking up reference data.
- **FR-002**: The system MUST NOT require the AI to output values it can calculate itself: ability modifiers, skill values, saving throw values, initiative and proficiency bonus.
- **FR-003**: The system MUST calculate those derived values from ability scores, proficiencies, class levels and recorded bonuses before the sheet is shown.
- **FR-004**: The system MUST ask the AI for spells and cantrips by name only, and MUST fill in each one's details from official reference data when a match exists.
- **FR-005**: The system MUST keep a spell the reference data doesn't recognize, showing it by name, and MUST NOT fail generation because of it.
- **FR-006**: The system MUST finish generation when reference data is unavailable, with spell details reduced to what is known.
- **FR-007**: Single-class and multiclass characters MUST continue to be produced in the shapes the character sheet already accepts.
- **FR-008**: The instructions sent to the AI MUST describe the expected character format once, without duplicate or conflicting copies.

**Level-up**

- **FR-009**: For a level-up, the system MUST ask the AI only for the fields that change, including removals, and MUST merge them into the existing character.
- **FR-010**: Fields not included in a level-up's changes MUST remain exactly as they were.
- **FR-011**: Level-ups MUST keep asking the player to choose subclass, feat or ability increase, and new spells when the prompt doesn't say, offering the official subclass list where one applies.
- **FR-012**: After merging a level-up, the system MUST recalculate the derived values listed in FR-002, and spell save DC and spell attack bonus, for the new level.

**Lookups and AI behavior**

- **FR-013**: When reference data has no match for a name, the system MUST return "not found" without making any extra AI request.
- **FR-014**: The system MUST ask the AI to spend minimal reasoning effort before answering, where the model supports it, and MUST still work with models that don't.
- **FR-015**: The system SHOULD ask the AI for a strictly structured answer where the model supports it, and MUST keep tolerating loosely formatted answers otherwise.
- **FR-016**: Reference data that doesn't change (class lists, spell lists, spell details) SHOULD be reused across requests instead of downloaded again each time.

### Key Entities

- **Character**: the full sheet a player sees and saves: identity, classes and levels, ability scores, proficiencies, combat stats, features, equipment, attacks, spells, story fields. Saved and imported files keep their current format.
- **Character draft**: what the AI returns for a new character, which is the character minus the derived values and spell details. The app completes it into a Character.
- **Level-up change set**: what the AI returns for a level-up: only the fields that are added, changed or removed. The app merges it into an existing Character.
- **Clarification**: a question the AI asks during a level-up, with optional answer choices. Unchanged from today.
- **Spell reference entry**: official details for one spell, looked up by name.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new character is produced with exactly 1 AI request (today it takes several, sometimes up to 10).
- **SC-002**: The median time from pressing Generate to seeing the sheet drops by at least 50% compared with the current version, on the same prompts and the same AI models.
- **SC-003**: The AI's answer for a new level 5 spellcaster is at least 40% shorter than today's.
- **SC-004**: A single-level level-up completes in less time than generating a new character of the same level.
- **SC-005**: Every derived number shown on a freshly generated or levelled-up sheet (modifiers, skills, saves, initiative, proficiency bonus) is arithmetically correct, in 100% of a sample of test generations.
- **SC-006**: For spells that exist in the reference data, the details shown match the reference in 100% of cases.
- **SC-007**: No extra AI requests are made for lookups that find no match.
- **SC-008**: All existing saved characters still import, display and level up without errors.

## Assumptions

- The app keeps using the same free AI models for now. Moving to a faster paid model is a separate decision and out of scope.
- The public D&D 5e reference service already in use stays the source of spell details. It covers the official core rules (SRD); spells outside it are kept by name, as FR-005 says.
- Armor class, hit points, speed, attacks and equipment stay the AI's choice, because they depend on gear and options the app doesn't model. Only purely arithmetic values are recalculated.
- Showing progress while the character streams in (fix 7 in the analysis) is out of scope for this feature.
- The other quick wins from the analysis (running lookups in parallel, trimming class-feature data, removing dead code, the "deception" field-name bug) may be done alongside this work where they touch the same code, but are not required by this spec, except FR-016.
- Timing comparisons are made on the same prompts and models, accepting that free models vary from run to run; medians over several runs are used.
