---

description: "Task list for Casting Spells"
---

# Tasks: Casting Spells

**Input**: Design documents from `/specs/011-casting-spells/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because the success criteria and the plan call for them. No test may reach an outside service.

**Organization**: Tasks are grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US6 from spec.md
- Paths are from the repository root. "Rules contract" is contracts/play-rules.md and "UI contract" is contracts/sheet-ui.md, both in this folder.
- "At both sizes" means 375×667 and 1440 pixels wide.

---

## Phase 1: Setup

- [X] T001 Run `pnpm install`, then `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists. If Playwright has no Chromium, ask before downloading one (quickstart step 1).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: one place that decides what a spell rolls, used by both tabs. It also fixes the missing damage buttons and the false healing (FR-011 to FR-013, without growth).

- [X] T002 [P] Extend tests/fixtures/srdSpells.ts with SRD replies, as the file's header describes: Cure Wounds, Bless, Hold Person, Detect Magic, Inflict Wounds, Moonbeam, Cone of Cold, Vampiric Touch, Spiritual Weapon, Ice Storm, Flame Strike, Meteor Swarm, Magic Missile, Scorching Ray, Disintegrate, Flame Blade, Shatter, Heal, Mass Heal, Regenerate, Aid, False Life, Wall of Ice, Wall of Thorns, Chain Lightning, Sacred Flame and Eldritch Blast. Include `heal_at_slot_level` and `higher_level`.
- [X] T003 [P] In tests/playChanges.test.ts, check that today's numbers are covered for damage, healing, a slot, a pact slot, sorcery points and a long rest. Add what is missing, and confirm it passes **before changing any app file**. Later tasks must not change these expectations.
- [X] T004 Create tests/spellRolls.test.ts for `spellLevel` and for `spellRolls` at the spell's own level, and confirm that it fails:
  - attack, damage and healing for each row of the rules contract's `spellRolls` table, with `attackType: 'none'` saved. Saves come in T045;
  - Vampiric Touch and a spell with unrelated dice in its description give no healing;
  - Aid and False Life give no healing. Mass Heal gives 700 and Regenerate `4d8 + 15`;
  - Ice Storm, Flame Strike and Meteor Swarm give both damage types when the saved text is exactly the partial one, and the saved text otherwise;
  - `MOD` becomes the spellcasting modifier. The abilities "CHA" and "Charisma" give the same one. With none set, there is no modifier and the note from the contract shows;
  - Toll the Dead still has both dice;
  - `spellLevel`: `'3'` is 3, a cantrip is 0 whatever it says, and `''` or `abc` in the spell list is `null`.
- [X] T005 In app/utils/characterUtils.ts, make `getSpellcastingAbilityScore` read the ability by its first three letters, and add a way to tell that none is set. In app/utils/spellAttackConfig.ts:
  - correct Thunderwave's save to CON and Regenerate to `4d8 + 15`, and add Mass Heal (700, no modifier);
  - replace `detectHealingSpell` and `extractHealingFormulaFromDescription` with one reader for the two healing wordings in research.md R4.
- [X] T006 Create app/utils/spellRolls.ts with `spellLevel` and `spellRolls(character, spell, level)` (research.md R4, data-model.md "Spell rolls"). Ignore the level for now. Keep the save as it shows today. T004 passes.
- [X] T007 In app/components/SpellEntry.tsx, take `character`, `spell`, `isCantrip` and the roll handlers, and get the rolls from `spellRolls`. Show its notes under the rolls. Remove the unused edit mode and its properties. Use it in app/components/character-sheet/SpellsTab.tsx and app/components/character-sheet/ActionsTab.tsx. In `SpellsTab`, put spells whose level can't be read under "Level unknown". Healing text now includes the modifier, so drop that argument from `handleRollHealing` in app/hooks/useCharacterSheet.ts.
- [X] T008 Update tests/actionsTab.test.ts and any e2e text that T007 changed, without weakening a check. Add to tests/actionsTab.test.ts: a cantrip with damage and `attackType: 'none'` has a damage button. `pnpm test` passes.

**Checkpoint**: every spell with readable damage has a damage button, and nothing offers false healing.

---

## Phase 3: User Story 1 - Cast a spell with a slot (Priority: P1) 🎯 MVP

**Goal**: cast, pick a slot, roll. The slot is counted.

**Independent Test**: with 1st- and 2nd-level slots, cast a 1st-level spell with each, then cast until no slot is left.

### Tests for User Story 1

> Write these first, and confirm that they fail.

- [X] T009 [P] [US1] Extend tests/spellRolls.test.ts for `castOptions`: slots that fit and are left, lowest first, then pact slots; a Warlock 5 / Wizard 1 gets both; each reason in the rules contract.
- [X] T010 [P] [US1] Extend tests/playChanges.test.ts for `castSpell`: for spell levels 1–9 and every kind of slot, exactly the chosen one is spent. A slot that is used up, too low or absent returns the same object. A cantrip spends nothing.
- [X] T011 [P] [US1] Create tests/e2e/casting.spec.ts, at both sizes:
  - a 1st-level spell with a 2nd-level slot spends that one, and its first roll comes in three taps from the open spell;
  - with none left, the reason shows and no slot can be chosen;
  - a cantrip is cast with one tap, from Actions too;
  - Shield shows the confirmation and no rolls;
  - an attack spell follows Advantage and the Crit switch;
  - Cancel, Escape and a tap outside spend nothing. A double tap on a slot spends one;
  - Undo says "Undo casting …" and gives the slot back, and the rolls stay in the history;
  - rolls work without casting, and there is no Cast button in Edit mode;
  - the cast is announced once.

### Implementation for User Story 1

- [X] T012 [US1] In app/utils/spellRolls.ts, add `castOptions(character, spell, isCantrip)` for slots and cantrips. In app/utils/playChanges.ts, add `castSpell(c, spell, how)` with the kinds in data-model.md "How a spell is cast", without concentration.
- [X] T013 [P] [US1] Create app/components/character-sheet/CastPicker.tsx as in the UI contract's "Ways to cast": a group named "Cast … with", focus on the first choice, Cancel, and closing with `useDismiss`.
- [X] T014 [US1] In app/hooks/useCharacterSheet.ts, add `handleCast` through `applyPlayChange` with the label "casting …" and its notice, the open picker, and the last cast (list, position, level). Forget the last cast on undo, long rest, import and when editing starts (research.md R8).
- [X] T015 [US1] In app/components/SpellEntry.tsx, add the Cast button, the picker and the line that confirms the cast, in the order of the UI contract's "Open spell". Pass the handlers through `SpellsTab.tsx` and `ActionsTab.tsx` in app/components/character-sheet/, and app/routes/character-sheet.tsx.

**Checkpoint**: story 1 works on its own and could ship.

---

## Phase 4: User Story 2 - See what is left (Priority: P1)

**Goal**: slots and sorcery points read as how many are left.

**Independent Test**: open a fresh level 5 Paladin and a Sorcerer, spend and restore, and read the numbers.

### Tests for User Story 2

> Write these first, and confirm that they fail.

- [X] T016 [P] [US2] Create tests/spellsTab.test.ts in the style of tests/actionsTab.test.ts: a fresh Paladin shows "4 of 4 left"; 1 used shows 3; more used than there are shows "0 of …"; a pact slot shows its level; a Sorcerer with 2 of 5 points used shows "3 of 5 left"; "Use" is off at 0 left and "Restore" at all left.
- [X] T017 [US2] Extend tests/e2e/casting.spec.ts at both sizes: "Use" and "Restore" change the number and the filled markers, and a character saved with 1 of 4 used opens with 3 left.

### Implementation for User Story 2

- [X] T018 [US2] Create app/components/character-sheet/ResourceTracker.tsx from the markers and buttons in `SpellsTab.tsx`: filled markers are available, the count reads "N of M left", and the buttons read "Use" and "Restore" with today's accessible names. Use it for slots, pact slots and sorcery points in app/components/character-sheet/SpellsTab.tsx. Saved data still counts used ones (research.md R11).

**Checkpoint**: stories 1 and 2 work.

---

## Phase 5: User Story 3 - Keep track of concentration (Priority: P1)

**Goal**: the concentration spell stays in view, and the sheet asks for its saves.

**Independent Test**: cast a concentration spell, take hits of 5, 30 and enough to reach 0 HP, then cast a second one.

### Tests for User Story 3

> Write these first, and confirm that they fail.

- [X] T019 [P] [US3] Create tests/concentration.test.ts: `concentrationDC` for every damage from 1 to 100, plus 1000; every function in the rules contract's `concentration.ts` table; each row of data-model.md "Transitions"; `endingCondition` for all 14 conditions.
- [X] T020 [P] [US3] Extend tests/characterStore.test.ts, tests/characterDraft.test.ts and tests/lifeState.test.ts:
  - a good `concentratingOn` comes back exactly as written, and a character without it gains no key;
  - an empty or missing `spell`, a `level` of 0, 10 or text, and `saves` with 0, −1, 1.5 or text remove the whole field, and the rest loads;
  - a level-up keeps it, and the AI's `set` can't change it;
  - settling at 0 HP removes it, and above 0 HP keeps it.
- [X] T021 [US3] Extend tests/playChanges.test.ts:
  - casting a concentration spell sets it with its level, replaces another with no saves left over, and does nothing to it at 0 HP. Casting another kind of spell leaves it alone;
  - damage adds the full amount to `saves`, also when temporary HP absorbs it all. Damage to 0 HP, outright death and a long rest remove it;
  - after every play change from any state, `concentratingOn` exists only while `lifeState` is `up`;
  - T003's expectations are unchanged.
- [X] T022 [P] [US3] Extend tests/undo.test.ts: a cast, a hit, a hit to 0 HP, a passed and a failed save, ending by hand and a long rest are each undone exactly.
- [X] T023 [US3] Extend tests/e2e/casting.spec.ts, with dice forced as in tests/e2e/advantage-crits.spec.ts, at both sizes:
  - "Concentrating: Bless" shows in every section without scrolling;
  - casting Hold Person, and Bless again, warns "This ends Bless." before anything is spent, and Cancel changes nothing. A concentration cantrip opens the list too;
  - 30 damage shows "Save DC 15" and 5 shows "Save DC 10". A total equal to the DC keeps it and one below loses it. Advantage applies and resets;
  - two hits ask for two saves, a failure clears both, and a reload keeps them due;
  - "Passed", "Failed" and "End concentration" work in the panel;
  - a Constitution save that isn't a number opens the panel with the reason and makes no roll;
  - Stunned shows "Stunned ends it" and "End", and changes nothing by itself;
  - saving 0 HP in Edit mode ends it, and Cancel doesn't;
  - the long rest question mentions it. A JSON export and import keep it;
  - each change is announced once.

### Implementation for User Story 3

- [X] T024 [US3] In app/types/character.ts, add `concentratingOn?: { spell: string; level?: number; saves?: number[] }`, following data-model.md: `spell` "Not empty. The name when cast; later renames don't change it"; `level` "Whole number from 1 to 9. Absent for a cantrip, or when the level isn't known"; `saves` "Damage of each hit that still needs a save, oldest first. Whole numbers above 0. Absent when empty".
- [X] T025 [US3] Create app/utils/concentration.ts with the functions in the rules contract. The DC is `min(30, max(10, floor(damage / 2)))`.
- [X] T026 [US3] Use them in app/utils/playChanges.ts (`castSpell`, `applyDamage`, `longRest`), app/utils/lifeState.ts (`settleLifeState`) and app/utils/characterStore.ts (`cleanStatus`). Add `concentratingOn` to the covered fields in app/utils/undo.ts. HP, temporary HP and death saves must come out as today.
- [X] T027 [US3] In app/hooks/useCharacterSheet.ts:
  - add handlers to roll the oldest save, mark it passed or failed, and end concentration, with the undo labels in the rules contract;
  - roll through the d20 helper, named "Concentration", with the Constitution save value, and set "Kept …" or "Lost …" as the roll notice (research.md R10);
  - join the concentration notice to the life notice, and extend the long rest question.
- [X] T028 [P] [US3] Create app/components/character-sheet/ConcentrationPanel.tsx as in the UI contract: the spell and level, the saves that are due, "Passed", "Failed" and "End concentration", and the reason when the save can't be rolled.
- [X] T029 [US3] In app/components/character-sheet/StatusBar.tsx, show concentration in row 1 when the character is up: name, "Save DC …", and "End" with the reason while a condition ends it. Open the panel where the Death saves panel opens. Pass the handlers in app/routes/character-sheet.tsx.
- [X] T030 [US3] In app/components/character-sheet/CastPicker.tsx, add the warning, and the "Cast" choice for a concentration cantrip while concentrating. Use it in app/components/SpellEntry.tsx. Take the level of a spell's rolls from the concentration spell when it wasn't the last cast.

**Checkpoint**: all P1 stories work.

---

## Phase 6: User Story 4 - Get the right dice for the slot (Priority: P2)

**Goal**: a higher slot, or a higher character level for cantrips, gives the right dice or says that it doesn't know.

**Independent Test**: cast spells with known and unknown growth at each slot level, and compare the dice with the rules.

### Tests for User Story 4

> Write these first, and confirm that they fail.

- [X] T031 [P] [US4] Create tests/spellGrowth.test.ts:
  - for every spell in tests/fixtures/srdSpells.ts with readable growth, the result equals the SRD's own table at every slot level up to 9th;
  - each "unknown" wording in the rules contract, and an empty text, give `null`;
  - every row of both tables in the rules contract, including cantrips at levels 1, 4, 5, 10, 11 and 17;
  - a typeless increase on damage with two dice terms is unknown;
  - a cantrip's text is read from the scaling field too.
- [X] T032 [P] [US4] Extend tests/spellRolls.test.ts: damage and healing at higher slots, and each growth note, with and without an "At Higher Levels" text. No note without a roll.
- [X] T033 [P] [US4] Extend tests/pdfFieldMapping.test.ts: a level 5 character with Fire Bolt saved as `1d10 fire` prints `2d10 fire` in both PDFs, Actions row and spell notes. Everything else is the same with and without `concentratingOn`.
- [X] T034 [US4] Extend tests/e2e/casting.spec.ts at both sizes: Fireball with a 5th-level slot rolls 10d6 under "Rolls for 5th level"; Magic Missile with a 2nd-level slot keeps its dice and shows the note and text; a spell cast at a higher level keeps its dice after a reload while concentrating on it, and another goes back to normal after the next cast.

### Implementation for User Story 4

- [X] T035 [US4] Create app/utils/spellGrowth.ts with `readGrowth`, `grow` and `cantripDamage` (research.md R1–R3). Exactly one increase must be found, or nothing. Read "1dl0" as 1d10 and "every two slot levels". Keep damage that isn't one of the cantrip's standard amounts.
- [X] T036 [US4] In app/utils/spellRolls.ts, use the level: grow damage and healing, use `cantripDamage` for cantrips, and add the notes in the rules contract.
- [X] T037 [US4] In app/components/SpellEntry.tsx, show the "Rolls for …" caption. The collapsed row shows cantrip damage at the character's level.
- [X] T038 [P] [US4] In app/utils/pdfFieldMapping.ts, use `cantripDamage` for cantrips in both places that print their damage. Change nothing else.

**Checkpoint**: stories 1–4 work.

---

## Phase 7: User Story 5 - Cast without a slot (Priority: P2)

**Goal**: rituals, items and features don't cost a slot.

**Independent Test**: cast a ritual as a ritual, and a leveled spell with "No slot", with and without slots left.

### Tests for User Story 5

> Write these first, and confirm that they fail.

- [X] T039 [P] [US5] Extend tests/spellRolls.test.ts and tests/playChanges.test.ts: "No slot" for every leveled spell, also without slots or a known level; the ritual choice only for rituals; neither spends a slot, and both start concentration with the spell's own level.
- [X] T040 [US5] Extend tests/e2e/casting.spec.ts at both sizes: a ritual spends nothing and its choice says "10 minutes longer"; with no slots left, both choices still work; a spell with an unknown level offers only "No slot", with the reason.

### Implementation for User Story 5

- [X] T041 [US5] Add the `ritual` and `free` kinds to `castOptions` in app/utils/spellRolls.ts and `castSpell` in app/utils/playChanges.ts.
- [X] T042 [US5] Show both choices in app/components/character-sheet/CastPicker.tsx, with "No slot" last and under the reason when no slot fits. Add their confirmations in app/components/SpellEntry.tsx and their notices in app/hooks/useCharacterSheet.ts.

**Checkpoint**: stories 1–5 work.

---

## Phase 8: User Story 6 - Know which save to call for (Priority: P3)

**Goal**: save spells read "DEX save, DC 15".

**Independent Test**: look at save spells with a known and an unknown ability, before and after the save DC changes.

### Tests for User Story 6

> Write these first, and confirm that they fail.

- [X] T043 [P] [US6] Extend tests/spellRolls.test.ts: the ability from the save field or the built-in list, with the character's DC, also when the saved number is older; the DC alone when the ability isn't known; the saved number when the character has no DC.
- [X] T044 [US6] Extend tests/spellsTab.test.ts: "DEX save, DC 15" in an open Fireball, and "DEX 15" in its collapsed row.

### Implementation for User Story 6

- [X] T045 [US6] Add the save to `spellRolls` in app/utils/spellRolls.ts, and show it in app/components/SpellEntry.tsx as in the UI contract. Remove the two parsers for the DC there that are no longer used.

**Checkpoint**: all stories work.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T046 In tests/e2e/layout.spec.ts and tests/e2e/touch.spec.ts, add a character who concentrates on a spell with a long name, has a save due, Stunned and another condition on, and something to undo:
  - no overflow at 320, 360, 390, 768, 1024 and 1440 pixels, with the cast list and the panel open and closed;
  - no target under 44×44 pixels;
  - at 375×667, row 1 and the save button are fully visible in every section, and all six saves in Stats.

  Fix what fails in app/components/character-sheet/StatusBar.tsx and app/components/character-sheet/CastPicker.tsx.
- [X] T047 [P] Update README.md: casting, concentration and what is left. Update the long rest tooltip in app/components/character-sheet/CharacterSheetHeader.tsx.
- [X] T048 Confirm with `git diff` that app/routes/, apart from character-sheet.tsx, app/utils/spellLookup.server.ts and owlbear-extension/ have no changes. Then run `pnpm check` from package.json. Everything passes.
- [X] T049 Follow quickstart.md steps 2–4 in this folder, including keyboard and grayscale. Report any step that couldn't be done, such as a real screen reader.
- [ ] T050 When the work merges, mark phase 4's Status in docs/play-experience-roadmap.md, and update phases 1–3, which are merged but not marked.

---

## Dependencies & Execution Order

```text
Setup (T001) → Foundational (T002–T008)
                 ├─ US1 (T009–T015) ─┬→ US3 (T019–T030) → US4 (T031–T038)
                 │                   └→ US5 (T039–T042)
                 ├─ US2 (T016–T018)
                 └─ US6 (T043–T045)
All stories → Polish (T046–T050)
```

- **US1, US2, US6**: need only the foundation.
- **US3**: needs US1's cast.
- **US4**: the rules need only the foundation. Its e2e test needs US1, and the reload check in T034 needs US3.
- **US5**: needs US1. Its concentration checks need US3.
- Tests come before the code they check, in every story.
- Every story changes `SpellEntry.tsx` or `SpellsTab.tsx`, so do the stories one after the other, in priority order.
- Tasks that share a file go one after the other: spellRolls.ts (T006, T012, T036, T041, T045), SpellEntry.tsx (T007, T015, T030, T037, T042, T045), useCharacterSheet.ts (T007, T014, T027, T042), playChanges.ts (T012, T026, T041), SpellsTab.tsx (T007, T015, T018), CastPicker.tsx (T013, T030, T042, T046), StatusBar.tsx (T029, T046), character-sheet.tsx (T015, T029), spellRolls.test.ts (T004, T009, T032, T039, T043), playChanges.test.ts (T003, T010, T021, T039), spellsTab.test.ts (T016, T044) and casting.spec.ts (T011, T017, T023, T034, T040).

## Parallel Examples

```text
Foundation:  T002 + T003
US1 tests:   T009 + T010 + T011
US1 code:    T013 alongside T012
US2 tests:   T016, then T017
US3 tests:   T019 + T020 + T022, alongside T021
US3 code:    T028 alongside T027
US4 tests:   T031 + T032 + T033
US4 code:    T038 alongside T036, once T035 is in
US5 tests:   T039, then T040
US6 tests:   T043, then T044
```

## Implementation Strategy

**MVP**: phases 1–3. Casting counts the slot and offers the right kinds of rolls. Until US4 is in, a higher slot rolls the spell's own dice without saying so, as today.

**Recommended first release**: everything up to US4 (phases 1–6), because after a cast with a higher slot players will expect the higher dice.

**Then** add US5 and US6, and stop at each checkpoint to run its independent test.

Commit after each task or small group, and keep T003's expectations unchanged throughout.
