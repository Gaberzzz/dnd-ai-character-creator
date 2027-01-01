---

description: "Task list for Advantage, Crits and Easy Rolling"
---

# Tasks: Advantage, Crits and Easy Rolling

**Input**: Design documents from `/specs/009-advantage-crits-easy-rolling/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because the plan and quickstart step 1 call for them. No test may reach an outside service.

**Organization**: Tasks are grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US5 from spec.md
- Paths are from the repository root. "Results contract" is contracts/roll-results.md and "UI contract" is contracts/sheet-ui.md, both in this folder.

---

## Phase 1: Setup

- [X] T001 Run `pnpm install`, make a Chromium available for Playwright (quickstart step 1; ask before downloading one), then run `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: one d20 function for stories 1 and 2, without changing today's results (FR-026).

- [X] T002 In tests/diceRoller.test.ts, check that "results that must stay the same" covers `rollAttack`, `rollSavingThrow`, `rollSkillCheck` and `rollAbilityCheck` with +3, 0 and −2, `rollDamage` with one and with several dice groups, and `rollHealing`. Add what is missing, with dice that aren't a natural 20 or 1, and confirm it passes **before changing any app file**. Later tasks must not change these expectations.
- [X] T003 In app/utils/diceRoller.ts, replace the bodies of the four d20 functions with one internal `rollD20(type, name, modifier)`, keeping their names, arguments and exact breakdown text, including the double space before a negative modifier. T002 still passes.

**Checkpoint**: nothing a player can see has changed.

---

## Phase 3: User Story 1 - Roll with advantage or disadvantage (Priority: P1) 🎯 MVP

**Goal**: any attack, save, skill, ability check or initiative roll can have advantage or disadvantage.

**Independent Test**: make each kind of d20 roll in each mode. Check both dice, the one that counted, the total, and that the setting goes back to normal.

### Tests for User Story 1

> Write these first, and confirm that they fail.

- [X] T004 [P] [US1] Extend tests/diceRoller.test.ts for `mode`:
  - each row of the results contract's "d20 rolls" table that has no `natural`, exactly, with forced dice (research.md R11), for all four functions;
  - `rolls` holds both dice in the order rolled, `formula` stays `d20+7`, and the modifier is added once;
  - 1,000 rolls per mode: advantage always counts the higher die and disadvantage the lower, and the total matches the breakdown.
- [X] T005 [P] [US1] Create tests/e2e/advantage-crits.spec.ts using `samplePaladin` with all six saves added, dice forced with `page.addInitScript`, on a phone and at 1440 pixels wide:
  - with Advantage chosen, one attack gives one history entry with both dice, and the bar is back on Normal;
  - the same for a save, a skill, an ability check, initiative and a spell attack;
  - damage, healing, a hit die and a custom `d20` don't use or reset the setting;
  - choosing Normal again cancels it, changing section keeps it, and a reload resets it;
  - the bar stays in view after scrolling to the bottom of every section, and isn't shown in Edit mode;
  - a quick double click on a roll makes two rolls, the first with advantage and the second without.

### Implementation for User Story 1

- [X] T006 [US1] In app/utils/diceRoller.ts, export `RollMode = 'normal' | 'advantage' | 'disadvantage'`, and give `rollD20` and the four functions an optional last argument `mode = 'normal'`. Write the notes as in the results contract, such as `(advantage: 15 over 9)` (research.md R1, R2).
- [X] T007 [US1] In app/hooks/useCharacterSheet.ts, add `rollMode` state (not saved) and one helper that every d20 handler uses: it rolls with the mode, then sets it to `normal`. Add `handleRollInitiative` there, and remove `rollInitiative` from app/routes/character-sheet.tsx. Importing a character also resets the mode.
- [X] T008 [P] [US1] Create app/components/character-sheet/RollModeBar.tsx: a group named "Next d20 roll" with the buttons Disadvantage, Normal and Advantage, `aria-pressed`, a check mark on the chosen one, and at least 44×44 pixels on touch screens (UI contract, "Advantage bar").
- [X] T009 [US1] In app/routes/character-sheet.tsx, show `RollModeBar` in the pinned container under `VitalsStrip`, outside Edit mode only. Show the container on desktop too, with `VitalsStrip` and `RollToast` still hidden there.
- [X] T010 [US1] In app/components/character-sheet/SpellsTab.tsx, raise the spell headings' `scroll-mt-20` so that they clear the taller pinned area. In tests/e2e/layout.spec.ts, compare the heading with the pinned container's real bottom edge instead of 56 pixels.

**Checkpoint**: story 1 works on its own and could ship.

---

## Phase 4: User Story 2 - Spot a natural 20 or 1, and roll crit damage (Priority: P1)

**Goal**: natural 20s and 1s stand out, and a switch on each attack doubles its dice.

**Independent Test**: force a 20, a 1 and a 15 on an attack and compare them. With the switch on, roll damage, Sneak Attack and a smite, and check the dice, the totals and the slots.

### Tests for User Story 2

> Write these first, and confirm that they fail.

- [X] T011 [P] [US2] Extend tests/diceRoller.test.ts:
  - the `natural` rows of the "d20 rolls" table, including a dropped 20 under disadvantage, and a 15 + 5 = 20 that isn't natural;
  - custom rolls: `d20+5` showing 20 or 1 is marked, and `2d20` and `d12` never are. Damage and healing never set `natural`;
  - each row of the "Crit damage" table: 1,000 rolls in range, exactly twice the dice, flat amounts once, name ending in "(Crit damage)", formula ending in " (crit)", and `null` for `special`.
- [X] T012 [P] [US2] Create tests/critSwitches.test.ts for every row of the event table in research.md R6, including two attacks with the same name, and a natural 20 with one attack while another's switch is on.
- [X] T013 [P] [US2] Extend tests/bonusDamageFeatures.test.ts: with `crit`, labels show doubled dice ("Sneak Attack (4d6)", "2nd level (6d8)"), `dice` stays the normal amount, and Brutal Critical and Savage Attacks are unchanged.
- [X] T014 [P] [US2] Extend tests/actionsTab.test.ts: a Crit switch named "{attack} crit" on `+7` and on `special`, none on `DC 13 DEX`, with the right `aria-checked`. A cantrip with an attack roll has one, and a save cantrip doesn't.
- [X] T015 [US2] Extend tests/e2e/advantage-crits.spec.ts, on a phone and at 1440 pixels wide:
  - a natural 20 with the Longsword shows the badge in the history (and in the pop-up on the phone), and turns on only its switch. One tap on its damage then gives 6–20 for `1d8 + 4`;
  - the switch stays on after damage and bonus damage, and goes off after another attack's to-hit roll or by hand;
  - a 2nd-level smite as a crit rolls 6d8 and uses one slot;
  - Edit and Save keep the switch. Cancel, deleting a weapon and a reload turn it off;
  - a visible or hidden status region announces the result once, and says when a switch changes.

### Implementation for User Story 2

- [X] T016 [US2] In app/utils/diceRoller.ts, add `natural?: 20 | 1` to `RollResult` and `SharedRollResult`. Set it, with its note, in `rollD20` and for a custom roll of exactly one d20 (data-model.md: "Set only when the d20 that counted shows 20 or 1. Any other value from another player is ignored.").
- [X] T017 [US2] In app/utils/diceRoller.ts, add `crit = false` as the last argument of `rollDamage`. Double the `count` of each dice term after `parseDamage` has accepted the text, so the 100-dice limit applies to what is written (research.md R3).
- [X] T018 [P] [US2] Create app/utils/critSwitches.ts: functions for the keys `attack:<position>` and `spell:<name>`, and pure functions for a to-hit roll, a toggle and a reset, following research.md R6.
- [X] T019 [P] [US2] In app/utils/bonusDamageFeatures.ts, add `crit = false` to `getBonusDamageFeatures`. Double the dice in labels only, and never for `critOnly` features (research.md R7).
- [X] T020 [US2] In app/hooks/useCharacterSheet.ts, add the crit switches:
  - attack, damage, bonus damage and smite handlers take the attack's key. To-hit rolls update the switches, and the other three roll crits when it is on, except `critOnly` features;
  - reset on deleting a weapon, cancelling an edit and importing;
  - keep a short text for the latest roll, "Crit on for Longsword" or "Crit off", only when a to-hit roll changed a switch.
- [X] T021 [US2] In app/components/character-sheet/ActionsTab.tsx and app/components/SpellEntry.tsx, add the Crit switch (UI contract, "Crit switch") and pass the keys. Pass it through app/components/character-sheet/SpellsTab.tsx too, so that a cantrip agrees with itself in both sections.
- [X] T022 [P] [US2] In app/components/character-sheet/RollHistoryInlinePanel.tsx, add the natural 20 and natural 1 badges to both views, for the player's and other players' rolls. Check the value is exactly 20 or 1. Hide the badge from screen readers, because the breakdown says it.
- [X] T023 [US2] In app/components/character-sheet/RollToast.tsx, add the same badge and the crit text. In app/routes/character-sheet.tsx, add a hidden status region with the same words, on desktop only, so that each result is announced once at every width (research.md R10).

**Checkpoint**: stories 1 and 2 work.

---

## Phase 5: User Story 3 - Tap anywhere on a row to roll (Priority: P2)

**Goal**: the name, the number and the icon all roll.

**Independent Test**: activate every row by touch, mouse and keyboard, on its name, its number and the space between.

### Tests for User Story 3

> Write these first, and confirm that they fail.

- [X] T024 [P] [US3] Update tests/actionsTab.test.ts to the accessible names in the UI contract's "Rows that roll" table. A save-based attack's name isn't a button, and neither is empty damage. No Crit switch is inside another button.
- [X] T025 [US3] Extend tests/e2e/advantage-crits.spec.ts:
  - for each row in the table, clicking the name, the number and the gap each makes exactly one roll;
  - each row is one Tab stop, with a visible focus ring, and works with Enter and with Space;
  - proficiency is in the accessible name, and outside Edit mode there are no checkboxes in Stats;
  - in Edit mode rows don't roll, and the proficiency checkboxes work;
  - a touch scroll that starts on a row makes no roll.
- [X] T026 [P] [US3] Update tests/e2e/play.spec.ts where it relies on the small die icon: the desktop test's 0.6 opacity, and the count of roll buttons if it changes. Keep what each test is there to prove.

### Implementation for User Story 3

- [X] T027 [US3] Create app/components/character-sheet/RollRow.tsx, and its style in app/utils/theme.ts: one `<button>` with a background, border, focus ring and die icon, at least 44×44 pixels on touch screens (research.md R8).
- [X] T028 [P] [US3] In app/components/character-sheet/AbilityCardsPanel.tsx, use `RollRow` for ability checks, saves and skills outside Edit mode, with a filled or empty mark for proficiency. Edit mode's markup doesn't change.
- [X] T029 [P] [US3] In app/components/character-sheet/ActionsTab.tsx, use `RollRow` for the attack row and the damage row, with the Crit switch beside the damage row. The switch wraps to its own line when there is no room.
- [X] T030 [P] [US3] In app/components/character-sheet/VitalsStrip.tsx and app/components/character-sheet/CombatStatsBar.tsx, make initiative one `RollRow`.

**Checkpoint**: stories 1–3 work.

---

## Phase 6: User Story 4 - Find any save at once on a phone (Priority: P2)

**Goal**: six saves at the top of Stats.

**Independent Test**: open Stats at 375×667 pixels. All six saves are fully visible and roll with one tap.

### Tests for User Story 4

> Write these first, and confirm that they fail.

- [X] T031 [US4] Extend tests/e2e/layout.spec.ts with a character that has all six saves:
  - at 375×667, each save is fully below the pinned area and above the bottom bar, without scrolling. Proficient ones are marked;
  - each save shows once on a phone. At 768 and 1440 pixels the card is hidden, and each save is in its ability's card;
  - in Edit mode on a phone, the card is hidden, and saves can be edited in the ability cards;
  - with two saves missing, the other four show.

### Implementation for User Story 4

- [X] T032 [US4] Create app/components/character-sheet/SavingThrowsCard.tsx from `RollRow`, in two columns, in the UI contract's order.
- [X] T033 [US4] In app/components/character-sheet/LeftStatsPanel.tsx, put the card first, on phones and outside Edit mode only. In app/components/character-sheet/AbilityCardsPanel.tsx, hide the save rows in the same case.

**Checkpoint**: stories 1–4 work.

---

## Phase 7: User Story 5 - Show the table the same result (Priority: P3)

**Goal**: other players and the Owlbear extension see what the player sees.

**Independent Test**: compare one advantage roll, one natural 20 and one crit on the roller's sheet, a second browser and the extension.

The results text comes with stories 1 and 2, so this story proves it. If a test fails, fix the text, not the route or the extension.

- [X] T034 [P] [US5] Extend tests/api.rolls.test.ts: a roll with `natural` comes back as sent, and a roll without it still works.
- [X] T035 [US5] Extend tests/e2e/advantage-crits.spec.ts:
  - one advantage roll posts one roll to `/api/rolls`, whose total and breakdown match the pop-up;
  - another player's roll with `natural: 20` has the badge. One without it, or with `natural: 7`, looks as today.
- [X] T036 [US5] Confirm that app/routes/api.rolls.tsx and owlbear-extension/ have no changes, and that the message built in owlbear-extension/src/useRollBridge.ts reads well with the new names and breakdowns.

**Checkpoint**: all stories work.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T037 [P] Update README.md: advantage, natural 20s, the Crit switch and tapping rows.
- [X] T038 [P] In tests/e2e/layout.spec.ts and tests/e2e/touch.spec.ts, check that the existing width and target-size tests cover the bar, the rows, the switch when on, and the saves card. Add cases for what they miss.
- [X] T039 Run `pnpm check` from package.json. Everything passes, and the PDF and saved-character tests needed no change (FR-028).
- [X] T040 Follow quickstart.md steps 2–4 in this folder, including keyboard, grayscale and a second browser. Report any step that couldn't be done, such as a real screen reader or Owlbear Rodeo.
- [ ] T041 When the work merges, mark phase 2's Status in docs/play-experience-roadmap.md. Phase 1's Status still says "In review", so update it too.

---

## Dependencies & Execution Order

```text
Setup (T001) → Foundational (T002–T003)
                 ├─ US1 (T004–T010) → US2 (T011–T023) ─┐
                 └─ US3 (T024–T030) → US4 (T031–T033)  ├─ US5 (T034–T036) → Polish (T037–T041)
```

- **US1**: needs only the foundation.
- **US2**: needs US1, because both change `rollD20` and the hook's d20 helper.
- **US3**: doesn't need US1 or US2, but T024 and T029 also cover the Crit switch. If US3 is done first, leave that part for US2.
- **US4**: needs `RollRow` from US3.
- **US5**: needs US1 and US2.
- Tests come before the code they check, in every story.
- Tasks that share a file go one after the other: diceRoller.ts (T003, T006, T016, T017), useCharacterSheet.ts (T007, T020), character-sheet.tsx (T007, T009, T023), ActionsTab.tsx (T021, T029), SpellsTab.tsx (T010, T021), AbilityCardsPanel.tsx (T028, T033), layout.spec.ts (T010, T031, T038) and advantage-crits.spec.ts (T005, T015, T025, T035).

## Parallel Examples

```text
US1 tests:  T004 (diceRoller.test.ts) + T005 (advantage-crits.spec.ts)
US1 code:   T008 (RollModeBar.tsx) alongside T006
US2 tests:  T011 + T012 + T013 + T014 (four files)
US2 code:   T018 + T019 + T022 (three files; T022 needs T016 first)
US3 tests:  T024 + T026
US3 code:   T028 + T029 + T030, after T027
US5:        T034 alongside T035
Polish:     T037 + T038
```

## Implementation Strategy

**MVP**: phases 1–3. Advantage and disadvantage alone are worth shipping.

**Then** add one story at a time in order, and stop at each checkpoint to run its independent test. US1 and US2 together cover both P1 stories. US3 and US4 make rolling easier, and US5 is mostly proof.

Commit after each task or small group, and keep the "results that must stay the same" tests unchanged throughout.
