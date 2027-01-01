---

description: "Task list for Correct Roll Numbers"
---

# Tasks: Correct Roll Numbers

**Input**: Design documents from `/specs/008-correct-roll-numbers/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because the plan and quickstart step 1 call for them. No test may reach an outside service.

**Organization**: Tasks are grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US5 from spec.md
- Paths are from the repository root. "Formula contract" is contracts/damage-formula.md and "UI contract" is contracts/sheet-ui.md, both in this folder.

---

## Phase 1: Setup

- [X] T001 Run `pnpm install`, then `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: catch any change to rolls that are right today (FR-023).

- [X] T002 In tests/diceRoller.test.ts, add tests of today's results with a fixed `Math.random`, and confirm they pass **before changing any app file**. Record the whole result except `id` and `timestamp` for:
  - `rollDamage` with `1d8 + 4 slashing`, `1d8`, `2d6 - 1 fire`, and `1d8 necrotic` with 12 sides;
  - `rollHealing` with `1d8` and modifiers 0, 3 and −1;
  - `rollAttack`, `rollSavingThrow`, `rollSkillCheck` and `rollAbilityCheck` with +3, 0 and −2;
  - `rollCustomFormula` with `2d6+3` and `d20`.

  Later tasks must not change these expectations.

---

## Phase 3: User Story 1 - Roll the damage the attack really does (Priority: P1) 🎯 MVP

**Goal**: damage and healing use everything that is written, or don't roll and say why.

**Independent Test**: give a character the attacks in the spec's first table and roll each many times. Every result is in range, and its breakdown adds up. An attack with damage `special` gives a message and no roll.

### Tests for User Story 1

> Write these first, and confirm that they fail.

- [X] T003 [P] [US1] Create tests/damageFormula.test.ts for `parseDamage`:
  - every row of the "Results" table in the formula contract is read, with the right groups, types and notes (data-model.md, "Damage amount");
  - also read: `d8+3`, `1D8+3 Slashing`, `1d8+3slashing`, `1d8 magical slashing`, `1d8 plus 2`, `1d4 − 3` and `1d8 bludgeoning/piercing`;
  - every text in the contract's "Refused" list gives `null`;
  - limits: 1–100 dice per term, 2–1,000 sides, flat amounts up to 4 digits;
  - a 10,000-character text is refused in under 50 ms.
- [X] T004 [US1] Extend tests/diceRoller.test.ts:
  - replace the `parseDamageFormula` tests, including "falls back to 1d20 and warns when it cannot parse". `rollDamage` and `rollHealing` give `null` for every refused text;
  - 1,000 rolls of each row in the "Results" table stay in range, and the signed parts of the breakdown add up to the total, except where it says it can't go below 0;
  - each example breakdown in that table is matched exactly, with fixed dice;
  - `rollHealing('x', '1d8 + 2', 3)` adds both 2 and 3, and `rollHealing('Heal', '70')` gives 70.
- [X] T005 [P] [US1] Create tests/e2e/roll-numbers.spec.ts with a level 5 Paladin fixture, tests/fixtures/samplePaladin.ts, built from `sampleCharacter` and quickstart step 2 (Dexterity 10, initiative `+5`, the five attacks, Charisma 16, no `initiativeBonus`). On a phone and at 1440 pixels wide:
  - rolling Odd Relic's damage shows a `role="alert"` message that names the attack and its text. The history count doesn't change, and no request is posted to `/api/rolls`;
  - the message is still there after switching section, sits above the phone's bottom bar without covering the roll pop-up, and closes on Dismiss or the next successful roll;
  - Flame Tongue's damage shows "slashing" and "fire" in the history without being cut off;
  - nothing overflows at 360 pixels wide, using `expectNoOverflow` from tests/e2e/helpers.ts, and Dismiss is at least 44×44 pixels with touch.

### Implementation for User Story 1

- [X] T006 [US1] Create app/utils/damageFormula.ts with `parseDamage(text: string): DamageAmount | null`, following the grammar in the formula contract and the shape in data-model.md. Walk through tokens rather than using one large pattern (research R1). Also export `firstDieSides(text): number | null` for the sides of the first dice term.
- [X] T007 [US1] In app/utils/diceRoller.ts, make `rollDamage` and `rollHealing` use `parseDamage` and return `RollResult | null` (research R2, R3):
  - breakdowns follow the formula contract. Types are labelled only when there is more than one group, and notes go at the end;
  - `rolls` holds every die in order, `modifier` is the sum of the flat amounts, and `total` is never below 0;
  - the sides override applies to the first dice term, and the healing modifier is added to flat amounts;
  - delete `parseDamageFormula`. T002 and T004 pass.
- [X] T008 [P] [US1] Create app/components/character-sheet/RollProblem.tsx, which takes `{ problem: { name, text, missingDie? } | null, onDismiss }`. Use the two wordings in the UI contract, and cut the quoted text after 80 characters. Fix it to the bottom of the screen at every width, above the phone's bottom bar including its safe area. Keep the `role="alert"` element on the page when empty, and let taps pass through it then. Use `btnSecondary` from app/utils/theme.ts for Dismiss.
- [X] T009 [US1] In app/hooks/useCharacterSheet.ts, add `rollProblem` and `dismissRollProblem`. When a damage, healing or bonus damage roll gives `null`, set the problem instead of calling `addRoll`. `addRoll` clears it. A hit die that gives `null` must not be spent. Show `RollProblem` in app/routes/character-sheet.tsx. Depends on T007 and T008.
- [X] T010 [P] [US1] In app/components/character-sheet/RollHistoryInlinePanel.tsx, let the breakdown wrap instead of cutting it off with `truncate`, in both the normal and compact rows.
- [X] T011 [US1] In app/components/character-sheet/ActionsTab.tsx, offer a damage roll only when the attack's damage isn't blank.
- [X] T012 [US1] Fix the two spells (FR-024, FR-025), with tests in tests/diceRoller.test.ts:
  - in app/utils/spellAttackConfig.ts, set Prayer of Healing to `2d8`, and add `alternateDamage(spellName, damage)`, which gives the main damage with the other die (`2d8 necrotic` gives `2d12 necrotic`), or `undefined` for spells without a choice;
  - use it in app/components/character-sheet/ActionsTab.tsx and app/components/character-sheet/SpellsTab.tsx in place of the saved `altDamage`, so that saved characters are corrected too.

**Checkpoint**: no text produces an invented number. This can ship on its own.

---

## Phase 4: User Story 2 - Roll initiative with every bonus (Priority: P1)

**Goal**: the number shown, rolled and printed is Dexterity plus the character's bonus, and it can be edited.

**Independent Test**: open a character with Dexterity 10 and initiative +5. Check the number shown and rolled, set it to +9, reload, and raise Dexterity to 14.

### Tests for User Story 2

> Write these first, and confirm that they fail.

- [X] T013 [P] [US2] Extend tests/characterDerive.test.ts:
  - `initiativeOf` gives the result in every row of the table in research R4, and the Dexterity modifier when `initiative` is missing or not a number;
  - `setInitiative` and `setDexterity` follow the "Writing" table in data-model.md, including a number below the Dexterity modifier, and blank, `+` and `abc`;
  - `preserveImpliedBonuses` followed by `deriveStats` keeps the total for every row, and doesn't change its input.
- [X] T014 [P] [US2] Extend tests/pdfFieldMapping.test.ts: for every row of the R4 table, `Initiative` (original) and `init` (2024) equal the sheet's number.
- [X] T015 [P] [US2] Extend tests/api.character.test.ts: a level-up of a character with initiative +9, Dexterity 10 and no saved bonus keeps +9. One whose reply sets `initiativeBonus` to 5 gives +5. One that raises Dexterity to 12 gives +10.
- [X] T016 [US2] Add to tests/e2e/roll-numbers.spec.ts: the Paladin shows and rolls +5. After setting +9 and saving, it shows +9, also after a reload. Raising Dexterity to 14 shows +11 in the field and after saving. Cancel undoes both. Clearing the field and saving shows the Dexterity modifier. In tests/e2e/edit-export.spec.ts, an edited initiative survives export and import, and an untouched older character is exported exactly as it was imported.

### Implementation for User Story 2

- [X] T017 [US2] Add `initiativeBonus?: number` to `CharacterData` in app/types/character.ts, with a comment that it is added to the Dexterity modifier, can be negative and is absent on older characters. Simplify `DerivableCharacter` in app/utils/characterDerive.ts to match.
- [X] T018 [US2] In app/utils/characterDerive.ts, add `initiativeOf(character): number` by the rule in research R4, plus the pure functions `setInitiative(character, text)`, `setDexterity(character, score)` and `syncInitiative(character)`, which write both fields by the table in data-model.md. Make `preserveImpliedBonuses` set `initiativeBonus` from the same rule.
- [X] T019 [US2] In app/hooks/useCharacterSheet.ts, work out `calculatedInitiative` with `initiativeOf`. In `handleCharacterChange`, send `initiative` through `setInitiative` and `dexterity` through `setDexterity`, keeping today's skill and save updates. Call `syncInitiative` when editing starts and on Save. Nothing is written for a character that isn't changed.
- [X] T020 [US2] In app/routes/character-sheet.tsx, roll initiative with `initiativeOf` instead of the Dexterity modifier.
- [X] T021 [P] [US2] In app/utils/pdfFieldMapping.ts, fill `Initiative` and `init` from `initiativeOf`, signed. The snapshot in tests/__snapshots__/pdfTemplates.test.ts.snap must not change. Depends on T018.

**Checkpoint**: stories 1 and 2 work.

---

## Phase 5: User Story 3 - Use attacks that call for a saving throw (Priority: P2)

**Goal**: a save-based attack shows its save and DC, and offers only damage.

**Independent Test**: open a character with Breath Weapon (`DC 13 DEX`) and a longsword (`+7`). Compare the label and rolls of each.

### Tests for User Story 3

> Write these first, and confirm that they fail.

- [X] T022 [P] [US3] Create tests/attacks.test.ts for `readAttackBonus`, covering every example in data-model.md, "Attack bonus", plus `13 Dexterity save`, `dc 13 dex`, `−1`, `+5 vs AC`, `+PB` and empty text.
- [X] T023 [P] [US3] Create tests/actionsTab.test.ts, which renders `ActionsTab` as tests/playStyleSection.test.ts does. Check every row of the UI contract's "Attack card" table: the text shown, the full ability name for screen readers, and which of "Roll {name} Attack" and "Roll {name} Damage" exist. Edit mode still shows the text as typed.

### Implementation for User Story 3

- [X] T024 [US3] Create app/utils/attacks.ts with `readAttackBonus(text)`, which returns `{ kind: 'hit', bonus }`, `{ kind: 'save', dc, ability? }` or `{ kind: 'text', text }` (research R5).
- [X] T025 [US3] In app/components/character-sheet/ActionsTab.tsx, show each attack by its kind, following the UI contract. Only `hit` has a to-hit roll. In app/hooks/useCharacterSheet.ts, make `handleRollAttack` use `readAttackBonus` and roll nothing for the other kinds.

**Checkpoint**: stories 1–3 work.

---

## Phase 6: User Story 4 - Pay for a smite with a spell slot (Priority: P2)

**Goal**: rolling a smite spends a slot the character really has.

**Independent Test**: with a level 5 Paladin, smite until no slots are left, checking the count in Spells after each.

### Tests for User Story 4

> Write these first, and confirm that they fail.

- [X] T026 [P] [US4] Create tests/bonusDamageFeatures.test.ts for smite options (research R8):
  - Paladin 5: 1st (2d8, 4 left) and 2nd (3d8, 2 left). With `usedSpellSlots` `{ '2': 2 }`, 2nd has 0 left;
  - Paladin 1: no smite. Paladin 5 / Sorcerer 9: options up to their highest slot, never above 5d8;
  - Paladin 2 / Warlock 5: ordinary slots, plus a pact slot with key `warlock`;
  - Warlock 5 with Eldritch Smite: one option, 4d8, key `warlock`. Warlock 5 / Wizard 3 has no ordinary slots in it.
- [X] T027 [US4] Extend tests/actionsTab.test.ts: each option shows its slot, dice and number left, as worded in the UI contract. Options with 0 left are disabled. With none left at all, the button is disabled and reads "Divine Smite: no slots left".
- [X] T028 [US4] Add to tests/e2e/roll-numbers.spec.ts: two taps from the Longsword roll a 2nd-level smite and close the list, and Spells shows one 2nd-level slot used. Use up every slot, check the disabled button, reload, and check that it is still disabled. Restoring a slot in Spells makes it available again. The open list fits at 360 pixels wide.

### Implementation for User Story 4

- [X] T029 [US4] In app/utils/bonusDamageFeatures.ts, change `getBonusDamageFeatures` to take the character, and build smite options from `calculateSpellSlots` and `usedSpellSlots`. Each option has `label`, `dice`, `slotKey` ("1" to "9" or "warlock") and `left`. Divine Smite uses ordinary and pact slots, with 1 + slot level dice, at most 5. Eldritch Smite uses pact slots only, with 1 + slot level dice. Divine Smite needs Paladin level 2. Delete `paladinMaxSlotLevel` and `warlockMaxSlotLevel`.
- [X] T030 [US4] In app/hooks/useCharacterSheet.ts, add `handleRollSmite(name, option)`. Check that a slot is left in the current character, roll, then spend it with `applyPlayChange` and `changeSpellSlot`, and close the list. Recalculate the features when `usedSpellSlots` changes.
- [X] T031 [US4] In app/components/character-sheet/ActionsTab.tsx, show the options and the disabled states from the UI contract, and call `handleRollSmite`. Pass it through app/routes/character-sheet.tsx. Depends on T029 and T030.

**Checkpoint**: stories 1–4 work.

---

## Phase 7: User Story 5 - Get the right bonus damage for the build (Priority: P3)

**Goal**: each feature has the strength of the class that grants it, and is offered only where it can apply.

**Independent Test**: open the three multiclass characters in the spec with their classes in either order, and compare the bonus damage offered on each weapon.

### Tests for User Story 5

> Write these first, and confirm that they fail.

- [X] T032 [P] [US5] Extend tests/attacks.test.ts for `findWeapon`: "Flame Tongue Longsword", "+1 Hand Crossbow", "Daggers", "Longbow", "Dart" (finesse and ranged), "Javelin" (melee), "Light Hammer", and generic "Sword" and "Bow". Unknown: "Moonbrand", "Unarmed Strike", "Slingblade Oath" and an empty name.
- [X] T033 [P] [US5] Extend tests/bonusDamageFeatures.test.ts:
  - every multiclass example in the spec, in both class orders, plus an old single-class character (`withoutClasses()` from tests/fixtures/sampleCharacter.ts, with `class` and `level`);
  - every cell of the UI contract's "Bonus damage" table;
  - Brutal Critical on a Barbarian 9 is 1d12 for `1d12 + 4 slashing` and 1d6 for `2d6 + 4 slashing`. For `1 piercing` it has no dice. Savage Attacks does the same;
  - Planar Warrior becomes 2d8 at Ranger 11, not at total level 11.
- [X] T034 [US5] Extend tests/actionsTab.test.ts: an attack with no bonus damage has no extra row, and the touch-screen list of conditions covers only features offered on at least one attack. Add to tests/e2e/roll-numbers.spec.ts that Brutal Critical on a weapon with no die shows the "No weapon die found" message.

### Implementation for User Story 5

- [X] T035 [P] [US5] Create app/utils/weapons.ts with the standard weapon table (melee, ranged, finesse) and `findWeapon(name)`, which matches whole words, longest first, with simple plurals (research R6). Thrown weapons count as melee. Include generic words such as "sword", "axe", "mace", "spear" and "bow". Unarmed strikes stay unknown.
- [X] T036 [US5] In app/utils/bonusDamageFeatures.ts, make it `getBonusDamageFeatures(character, attack)`, following the table in research R7: the level of the granting class wherever it is listed, and the weapons each feature needs. Offer nothing on save-based attacks (`readAttackBonus`) or on spells known to `OFFENSIVE_SPELLS`, except Booming Blade and Green-Flame Blade, which are weapon hits. Offer everything on unknown weapons. Take the critical dice from `firstDieSides`. Depends on T035.
- [X] T037 [US5] In app/components/character-sheet/ActionsTab.tsx, work out the features for each attack, and the conditions list from those. In app/hooks/useCharacterSheet.ts, remove the shared `bonusDamageFeatures` value, and set the "missing die" problem when a critical feature has no dice. Update app/routes/character-sheet.tsx. Depends on T036.

**Checkpoint**: all five stories work.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T038 [P] Update README.md: under "Actions" in "Character Sheet Features", mention that smites spend spell slots, and how to write damage (`1d8 + 3 slashing + 1d6 fire`, with notes in brackets).
- [X] T039 Run `pnpm check` as defined in package.json, and fix anything this feature broke. Confirm with `git diff` that the T002 expectations and tests/__snapshots__/pdfTemplates.test.ts.snap haven't changed.
- [X] T040 Run step 2 of specs/008-correct-roll-numbers/quickstart.md in the running app, at desktop and phone width.
- [ ] T041 Run step 3 of specs/008-correct-roll-numbers/quickstart.md with real generated characters. It needs the user's OpenRouter key, which only they may enter. If it isn't available, report this as not checked. If the AI often writes damage that is refused, tell the user before widening the formula contract.
- [X] T042 [P] In docs/play-experience-roadmap.md, set phase 1's status to "In review". It becomes "Done" when the pull request merges.

---

## Dependencies & Execution Order

```text
Phase 1 → Phase 2 ─┬─► US1 (Phase 3) ─┬─► US4 (Phase 6) ─┐
                   ├─► US2 (Phase 4) ─┼──────────────────┼─► Phase 8
                   └─► US3 (Phase 5) ─┴─► US5 (Phase 7) ─┘
```

- **US1, US2 and US3** need only Phase 2. They share some files, listed below.
- **US4** needs US1, because rolls can now give `null`.
- **US5** needs US1 (`firstDieSides`, the message), US3 (`readAttackBonus`) and US4 (the new options).

**Shared files**: these tasks edit the same file, so don't run them at the same time.

| File | Tasks |
|---|---|
| app/hooks/useCharacterSheet.ts | T009, T019, T025, T030, T037 |
| app/components/character-sheet/ActionsTab.tsx | T011, T012, T025, T031, T037 |
| app/routes/character-sheet.tsx | T009, T020, T031, T037 |
| app/utils/bonusDamageFeatures.ts | T029, T036 |
| app/utils/characterDerive.ts | T017, T018 |
| tests/diceRoller.test.ts | T002, T004, T012 |
| tests/actionsTab.test.ts | T023, T027, T034 |
| tests/attacks.test.ts | T022, T032 |
| tests/bonusDamageFeatures.test.ts | T026, T033 |
| tests/e2e/roll-numbers.spec.ts | T005, T016, T028, T034 |

## Parallel Examples

- **US1**: T003 and T005 together. Later, T008 and T010 alongside T006 and T007.
- **US2**: T013, T014 and T015 together.
- **US3**: T022 and T023 together.
- **US5**: T032, T033 and T035 together.
- **Across stories**: US2's T013–T015, T017 and T018 alongside US1.

## Implementation Strategy

1. **MVP**: Phases 1–3. No roll gives an invented number.
2. **Initiative**: Phase 4. It is as important as the MVP and doesn't depend on it.
3. **Saves, then smites**: Phases 5 and 6.
4. **Multiclass**: Phase 7.
5. **Finish**: Phase 8.

Stop at any checkpoint to try the app. Each leaves it working. Only T041 needs an OpenRouter key.
