---

description: "Task list for Dropping to 0 HP and Status"
---

# Tasks: Dropping to 0 HP and Status

**Input**: Design documents from `/specs/010-zero-hp-status/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because SC-002 and the plan call for them. No test may reach an outside service.

**Organization**: Tasks are grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US5 from spec.md
- Paths are from the repository root. "Rules contract" is contracts/play-rules.md and "UI contract" is contracts/sheet-ui.md, both in this folder.

---

## Phase 1: Setup

- [X] T001 Run `pnpm install`, make a Chromium available for Playwright (quickstart step 1; ask before downloading one), then run `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: saved fields, the life state, and a place on screen. Every story uses them.

- [X] T002 In tests/playChanges.test.ts, check that today's numbers are covered for damage, healing, temporary HP, hit dice and a long rest above 0 HP. Add what is missing, and confirm it passes **before changing any app file**. Later tasks must not change these expectations (FR-013).
- [X] T003 [P] Create tests/lifeState.test.ts for `lifeState` and `settleLifeState`:
  - each row of the "Life state" table in data-model.md, with HP of `''`, `abc`, `-5`, `0` and `1`;
  - HP above 0 with marks still saved is `up`, and settling removes the `deathSaves` key;
  - settling returns the same object when there is nothing to remove.
- [X] T004 [P] Extend tests/characterStore.test.ts:
  - good values of all four new fields come back exactly as written, and a character without them gains no keys;
  - unknown or repeated conditions are left out and the good ones kept. Counts of 7, −1, 1.5 or text, exhaustion of 0, 9 or text, and `inspiration: 'yes'` are removed. The rest of the character loads;
  - `deathSaves` is removed when HP is above 0.
- [X] T005 [P] Extend tests/characterDraft.test.ts for `applyLevelUp`: conditions, exhaustion, Inspiration and, at 0 HP, death saves are kept. The AI's `set` can't change them. Death saves are removed when the level-up raises HP above 0.
- [X] T006 In app/types/character.ts, add four optional fields, following data-model.md:
  - `deathSaves?: { successes: number; failures: number; outright?: true }`: "Each count is a whole number from 0 to 3. Present only at 0 HP. Removed when both are 0 and `outright` isn't set.";
  - `conditions?: string[]`: "each once, in the order switched on";
  - `exhaustion?: number`: "Whole number from 1 to 6";
  - `inspiration?: true`: "Present only when the character has it".
- [X] T007 Create app/utils/lifeState.ts with `lifeState(c)` and `settleLifeState(c)` (research.md R1, R3). Read HP by its leading number, as the sheet does today. HP that can't be read is `up`.
- [X] T008 [P] Create app/utils/conditions.ts with `CONDITIONS`, the 14 keys in data-model.md with their names. Reminders come in T033.
- [X] T009 In app/utils/characterStore.ts, check the new fields in `parseCharacter` as data-model.md "Loading" says, and settle the life state. In app/utils/characterDraft.ts, settle it at the end of `applyLevelUp`. T004 and T005 pass.
- [X] T010 Create app/components/character-sheet/StatusBar.tsx as an empty pinned group named "Status". In app/routes/character-sheet.tsx, show it between `VitalsStrip` and `RollModeBar` at every width, outside Edit mode only. Add a hidden status region at every width for a new `statusNotice` from app/hooks/useCharacterSheet.ts. Each message gets a new key (research.md R8, R11).

**Checkpoint**: nothing a player can see has changed, except that damaged new fields are dropped on load.

---

## Phase 3: User Story 1 - Go down and roll death saves (Priority: P1) 🎯 MVP

**Goal**: at 0 HP the sheet says the character is dying, and counts death saves.

**Independent Test**: on a phone, take a character to 0 HP. Force death saves of 1, 9, 10 and 20, and check the counts, the outcome and the HP.

### Tests for User Story 1

> Write these first, and confirm that they fail.

- [X] T011 [P] [US1] Extend tests/lifeState.test.ts:
  - `applyDeathSave` for every die from 1 to 20, from no marks, from 2 successes and from 2 failures;
  - a 1 with two failures stops at 3, and a 20 gives HP `1` and no `deathSaves`;
  - the third success gives 3 successes and 0 failures;
  - nothing changes when `up`, `stable` or `dead`;
  - `setDeathSaves`, `setStable` and `reviveToDying`, for each "by hand" row of the transitions table in data-model.md.
- [X] T012 [P] [US1] Extend tests/diceRoller.test.ts for `rollDeathSave` in all three modes: type `saving-throw`, name `Death Save`, modifier 0, and the exact breakdowns in the rules contract.
- [X] T013 [P] [US1] Create tests/e2e/status.spec.ts, with dice forced as in tests/e2e/advantage-crits.spec.ts, at 375×667 and at 1440 pixels wide:
  - damage that takes HP to 0 shows "Unconscious, dying", both counts and "Death save" in every section without scrolling;
  - forced rolls of 1, 9, 10 and 20 give the counts and the outcome lines in the UI contract's "Roll results";
  - stable and dead have their own words and no "Death save" button;
  - Advantage decides by the higher die and goes back to Normal;
  - each control in the "Death saves panel" works, and Escape closes it;
  - a reload keeps the marks;
  - Edit: saving HP above 0 clears the marks, saving 0 HP shows dying, and Cancel changes nothing;
  - a character imported with 0 HP is dying, and one with empty HP isn't.

### Implementation for User Story 1

- [X] T014 [US1] In app/utils/lifeState.ts, add `applyDeathSave(c, die)`, `setDeathSaves(c, successes, failures)`, `setStable(c, stable)` and `reviveToDying(c)`, as pure functions that follow the transitions table in data-model.md.
- [X] T015 [P] [US1] In app/utils/diceRoller.ts, add `rollDeathSave(mode?)` on top of `rollD20` (research.md R5).
- [X] T016 [US1] In app/hooks/useCharacterSheet.ts:
  - rename `critNotice` to `rollNotice`, also in app/components/character-sheet/RollToast.tsx and app/routes/character-sheet.tsx;
  - add `handleRollDeathSave`, which does nothing unless dying, uses the d20 helper so that the mode applies and resets, applies the die that counted, and sets the outcome as the roll notice;
  - add handlers for marks, stable and "Not dead", with status notices;
  - settle the life state in `saveEditing`.
- [X] T017 [P] [US1] Create app/components/character-sheet/DeathSavesPanel.tsx with the controls for each state in the UI contract. Tapping a mark sets the count to it. Tapping the last mark that is on removes it.
- [X] T018 [US1] In app/components/character-sheet/StatusBar.tsx, add row 1 for dying, stable and dead: words and an icon for each, counts as text and dots, the "Death save" button, and the panel opened by the state, closed with `useDismiss`. Pass the handlers in app/routes/character-sheet.tsx.

**Checkpoint**: story 1 works on its own and could ship.

---

## Phase 4: User Story 2 - Take damage or healing while down (Priority: P1)

**Goal**: damage and healing at 0 HP, and very large hits, follow the rules.

**Independent Test**: at 0 HP apply damage, crit damage and healing. From above 0, apply hits just below and exactly at the amount that kills outright.

### Tests for User Story 2

> Write these first, and confirm that they fail.

- [X] T019 [P] [US2] Extend tests/playChanges.test.ts:
  - every row of the `applyDamage` table in the rules contract;
  - an unreadable current HP or maximum, or a maximum of 0, never kills outright;
  - healing, a hit die and a long rest bring back a dying, stable and dead character and remove `deathSaves`. Temporary HP does neither;
  - T002's expectations are unchanged.
- [X] T020 [US2] Extend tests/e2e/status.spec.ts, at both sizes:
  - the Crit switch shows beside Damage at 0 HP only. With it on, 3 damage adds two failures, and it is off afterwards, also after healing;
  - an outright death shows its reason, and "Not dead" goes back to dying with the earlier marks;
  - healing 1 at 0 HP removes row 1;
  - the long rest confirmation mentions death saves at 0 HP only;
  - damage at 0 HP is announced once.

### Implementation for User Story 2

- [X] T021 [US2] In app/utils/playChanges.ts, give `applyDamage` a last argument `crit = false` and add the consequences in research.md R4, without changing how HP and temporary HP are worked out. End `applyHealing`, `spendHitDie` and `longRest` by settling the life state.
- [X] T022 [P] [US2] Create app/components/character-sheet/DamageCritSwitch.tsx, with the switch role and the name "Damage is a crit", at least 44×44 pixels on touch screens.
- [X] T023 [US2] In app/hooks/useCharacterSheet.ts, add the crit state for damage. Pass it to `applyDamage`, and turn it off after each damage or healing. Set the status notice when the life state or the marks change ("Dying", "Dead", "Dying: 2 of 3 failures", "No longer dying"). Extend the long rest confirmation at 0 HP.
- [X] T024 [US2] Show the switch beside Damage at 0 HP in app/components/character-sheet/VitalsStrip.tsx and app/components/character-sheet/CombatStatsBar.tsx. Pass it in app/routes/character-sheet.tsx. In app/components/character-sheet/StatusBar.tsx, show the reason for an outright death.

**Checkpoint**: stories 1 and 2 work.

---

## Phase 5: User Story 3 - Undo a mistake (Priority: P1)

**Goal**: one tap takes back the latest change, up to 10 times.

**Independent Test**: make one change of each kind that undo covers, undo it, and compare the character with how it was.

### Tests for User Story 3

> Write these first, and confirm that they fail.

- [X] T025 [P] [US3] Create tests/undo.test.ts:
  - for damage (to above 0, to 0, outright, at 0), healing, temporary HP, a death save, each mark by hand, a slot, a pact slot, a sorcery point, a hit die and a long rest, undoing deep-equals the character before, including missing keys;
  - a change that changes nothing adds no entry. Missing, `''`, `0`, `'0'` and `{}` count as the same;
  - the list holds at most 10, newest first;
  - entries with the same `joinKey` join, and go away when the value ends where it started;
  - undo leaves other fields alone, such as a name or condition changed since;
  - exhaustion is put back only if it still has the entry's `after` value;
  - `editsBreakUndo` is true for current, temporary and maximum HP and for a class's name, subclass or level, and false for anything else, including an equal copy of `classes`.
- [X] T026 [US3] Extend tests/e2e/status.spec.ts, at both sizes:
  - 45 HP and 10 temporary HP, 50 damage, one undo: both are back, and the button said "Undo 50 damage";
  - three changes are undone newest first, and 12 changes only 10 times;
  - typing temporary HP "12" is one undo;
  - a smite's slot comes back and its roll stays in the history;
  - after an undone long rest everything is as before;
  - no Undo in Edit mode, after a reload, after an import, or after saving a new maximum HP. Saving a new name keeps it, and the undo then keeps the name;
  - a long rest taken in Edit mode can be undone after Cancel.

### Implementation for User Story 3

- [X] T027 [US3] Create app/utils/undo.ts with `recordChange`, `undoChange` and `editsBreakUndo` as pure functions over the seven covered fields (research.md R6, data-model.md "Undo entry").
- [X] T028 [US3] In app/hooks/useCharacterSheet.ts:
  - keep the undo list in state, and give `applyPlayChange` a required description, or `null` for changes that undo doesn't cover. Record from the character without unsaved edits;
  - describe every covered handler as in the rules contract's "Undo descriptions", including smites;
  - add `handleUndo`, with the status notice "Undone: …";
  - empty the list on import, and on Save when `editsBreakUndo` says so.
- [X] T029 [US3] Join temporary HP typing until the field gets focus again (research.md R7): a handler in app/hooks/useCharacterSheet.ts, called on focus in app/components/character-sheet/VitalsStrip.tsx and app/components/character-sheet/CombatStatsBar.tsx.
- [X] T030 [US3] In app/components/character-sheet/StatusBar.tsx, add row 2 with the Undo button and its description, only when there is something to undo. Pass it in app/routes/character-sheet.tsx.

**Checkpoint**: all P1 stories work.

---

## Phase 6: User Story 4 - Track conditions and exhaustion (Priority: P2)

**Goal**: active conditions show beside HP, each with a reminder.

**Independent Test**: switch on each condition, read its reminder, change exhaustion, reload, and take a long rest.

### Tests for User Story 4

> Write these first, and confirm that they fail.

- [X] T031 [P] [US4] Create tests/conditions.test.ts: 14 unique keys, each with a name and a reminder of at most 160 characters, and `exhaustionReminder` for levels 1–6 as in the rules contract. In tests/playChanges.test.ts, cover `toggleCondition`, `setExhaustion` (kept within 0–6, and removed at 0) and a long rest: exhaustion 3 → 2, 1 → removed, conditions and Inspiration kept.
- [X] T032 [US4] Extend tests/e2e/status.spec.ts, at both sizes:
  - Poisoned takes two taps to switch on, and then shows in every section;
  - with exhaustion 2 and three conditions, two names and "+2 more" show, and the accessible name lists all of them;
  - every reminder can be read without switching on. Rows keep their order while the panel is open, and active ones are first when it opens again;
  - exhaustion stops at 0 and 6;
  - a roll is the same with Poisoned on, and healing at 0 HP doesn't switch Unconscious off;
  - a reload, and a JSON export and import, keep everything;
  - undoing a long rest gives exhaustion back, unless it was set by hand since.

### Implementation for User Story 4

- [X] T033 [US4] In app/utils/conditions.ts, add the reminders and `exhaustionReminder(level)`. Write them in our own words, following the 2024 rules. Check each against the SRD 5.2, without copying its text, and list any that couldn't be checked.
- [X] T034 [US4] In app/utils/playChanges.ts, add `toggleCondition` and `setExhaustion`, and lower exhaustion by one in `longRest`. Empty values remove the key.
- [X] T035 [P] [US4] Create app/components/character-sheet/ConditionsPanel.tsx as in the UI contract's "Conditions panel": exhaustion first with − and + buttons, then a switch and reminder per condition, at most 60% of the screen high with its own scrolling.
- [X] T036 [US4] In app/hooks/useCharacterSheet.ts, add the handlers, without undo, and their status notices. Mention exhaustion in the long rest confirmation when there is any. Update the tooltip in app/components/character-sheet/CharacterSheetHeader.tsx.
- [X] T037 [US4] In app/components/character-sheet/StatusBar.tsx, add the Conditions button to row 2: exhaustion first, at most two names, then "+N more", and open the panel from it. Pass the handlers in app/routes/character-sheet.tsx.

**Checkpoint**: stories 1–4 work.

---

## Phase 7: User Story 5 - Track Inspiration (Priority: P3)

**Goal**: Inspiration is one tap, beside HP.

**Independent Test**: switch Inspiration on, change section, reload, and switch it off.

### Tests for User Story 5

> Write these first, and confirm that they fail.

- [X] T038 [US5] In tests/playChanges.test.ts, cover `toggleInspiration`: on sets `true`, and off removes the key. Extend tests/e2e/status.spec.ts at both sizes: it shows in every section, survives a reload and a long rest, and switching it changes neither the advantage setting nor the undo list.

### Implementation for User Story 5

- [X] T039 [US5] Add `toggleInspiration` in app/utils/playChanges.ts, its handler and status notice in app/hooks/useCharacterSheet.ts, and the switch at the start of row 2 in app/components/character-sheet/StatusBar.tsx. Pass it in app/routes/character-sheet.tsx.

**Checkpoint**: all stories work.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T040 In app/components/character-sheet/StatusBar.tsx and app/routes/character-sheet.tsx, put row 2 beside `RollModeBar` from 1280 pixels up (research.md R8). In app/components/character-sheet/SpellsTab.tsx, measure the pinned area when jumping to a spell level, instead of a fixed scroll margin.
- [X] T041 In tests/e2e/layout.spec.ts and tests/e2e/touch.spec.ts, add a character that is dying, has exhaustion, three conditions and Inspiration, and has something to undo:
  - no overflow at 320, 360, 390, 768, 1024 and 1440 pixels, with each panel open and closed;
  - no target under 44×44 pixels;
  - at 375×667, all six saves are still fully visible in Stats;
  - the jump to a spell level clears the pinned area while dying.
- [X] T042 [P] Extend tests/pdfFieldMapping.test.ts: both PDFs get the same fields with and without the four new fields (FR-033).
- [X] T043 [P] Update README.md: death saves, conditions, Inspiration and undo.
- [X] T044 Confirm with `git diff` that app/routes/api.rolls.tsx, app/utils/pdfFieldMapping.ts and owlbear-extension/ have no changes. Then run `pnpm check` from package.json. Everything passes.
- [X] T045 Follow quickstart.md steps 2–4 in this folder, including keyboard, grayscale and a second browser. Report any step that couldn't be done, such as a real screen reader.
- [ ] T046 Ask the user to read the reminders in app/utils/conditions.ts before merging.
- [ ] T047 When the work merges, mark phase 3's Status in docs/play-experience-roadmap.md. Phases 1 and 2 are merged but not marked, so update them too.

---

## Dependencies & Execution Order

```text
Setup (T001) → Foundational (T002–T010)
                 └─ US1 (T011–T018) → US2 (T019–T024) → US3 (T025–T030)
                                     → US4 (T031–T037) → US5 (T038–T039) → Polish (T040–T047)
```

- **US1**: needs only the foundation.
- **US2**: needs US1's marks and row 1.
- **US3**: undo itself needs only the foundation. Its tests for death saves and damage at 0 HP need US1 and US2.
- **US4**: needs only the foundation, except the last check in T032, which needs US3. It adds row 2 itself if US3 isn't in.
- **US5**: needs only the foundation, and adds row 2 itself if it comes first.
- US3, US4 and US5 change the same files, so do them one after the other.
- Tests come before the code they check, in every story.
- Tasks that share a file go one after the other: useCharacterSheet.ts (T010, T016, T023, T028, T029, T036, T039), StatusBar.tsx (T010, T018, T024, T030, T037, T039, T040), character-sheet.tsx (T010, T016, T018, T024, T030, T037, T039, T040), playChanges.ts (T021, T034, T039), lifeState.ts (T007, T014), conditions.ts (T008, T033), VitalsStrip.tsx and CombatStatsBar.tsx (T024, T029), playChanges.test.ts (T002, T019, T031, T038), lifeState.test.ts (T003, T011) and status.spec.ts (T013, T020, T026, T032, T038).

## Parallel Examples

```text
Foundation:  T003 + T004 + T005 (three test files); T008 alongside T007
US1 tests:   T011 + T012 + T013 (three files)
US1 code:    T015 + T017 alongside T014
US2 code:    T022 alongside T021
US3 tests:   T025 alongside T026
US4 code:    T035 alongside T034
Polish:      T042 + T043
```

## Implementation Strategy

**MVP**: phases 1–3. Knowing that the character is dying, and counting death saves, is worth shipping alone.

**Recommended first release**: all three P1 stories (phases 1–5). Until US2 is in, damage at 0 HP must be marked by hand, and until US3 is in, a mistyped hit can leave a character dying.

**Then** add US4 and US5, and stop at each checkpoint to run its independent test.

Commit after each task or small group, and keep T002's expectations unchanged throughout.
