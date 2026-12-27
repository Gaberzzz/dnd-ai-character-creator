---

description: "Task list for Mobile-Friendly UI"
---

# Tasks: Mobile-Friendly UI

**Input**: Design documents from `/specs/006-mobile-friendly-ui/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included. The plan and quickstart call for unit tests (Vitest) and browser tests (Playwright), and the owner chose on 2026-12-27 to have the browser tests block merges. No test may reach a real external service.

**Organization**: Tasks are grouped by user story (spec.md), so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US6 from spec.md
- Paths are from the repository root. "Sheet components" means `app/components/character-sheet/`.
- Phone is below 640px (`max-sm:`), tablet is 640–1,279px, desktop is 1,280px and up (`xl:`). Never pick components by reading the screen width in code (research R1).

---

## Phase 1: Setup

**Purpose**: Browser testing and shared test characters.

- [X] T001 Add `@playwright/test` as a dev dependency and a `test:e2e` script (`playwright test`) in package.json. Create playwright.config.ts: `testDir: 'tests/e2e'`, `testMatch: '**/*.spec.ts'`, Chromium only, `trace: 'off'`, and a `webServer` that runs `pnpm build && pnpm start` on port 4173 (set through `PORT`). Take the browser path from the optional environment variable `PLAYWRIGHT_CHROMIUM_PATH` (`launchOptions.executablePath`). Add `test-results/` and `playwright-report/` to .gitignore, .prettierignore and the ignore list in eslint.config.js.
- [X] T002 [P] Create tests/fixtures/sampleCaster.ts exporting `sampleCaster: CharacterData`: a name over 40 characters, 3 classes totalling level 17 or more (including Sorcerer and Warlock, so sorcery points and pact slots show), all 18 skills, all 6 saves, at least 40 spells over levels 1–9, 3 cantrips, 3 attacks and 8 features. Set `currentHitPoints` below the maximum and `temporaryHitPoints: '5'`.
- [X] T003 Create tests/e2e/helpers.ts (depends on T001, T002) with: `openSheet(page, character)`, which imports the character as a JSON file on `/` and accepts the browser alert; `expectNoOverflow(page)`, which fails if the page scrolls sideways or a visible element passes the right edge or is clipped, ignoring deliberate truncation; `smallControls(page)`, which lists **enabled** buttons, links, fields and checkboxes whose touch area (including a wrapping label) is under 44×44; and `mockNetwork(page)`, which answers `/api/rolls` with an empty list and blocks every other host.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The section model and shared styles that every sheet story uses.

**⚠️ CRITICAL**: US1, US2, US3 and US6 can't start until this phase is done. US4 and T032–T035 of US5 don't depend on it.

- [X] T004 [P] Create app/utils/sheetSections.ts and tests/sheetSections.test.ts. Export `SECTIONS` (`stats`, `actions`, `spells`, `rolls`, `inventory`, `features`, `background`), `TABS` (all except `stats` and `rolls`), `BAR_SECTIONS` (the first four), `MORE_SECTIONS` (the last three), labels, and `selectSection(state, section)` / `selectTab(state, tab)`. Rules from data-model.md: "Choosing a section that is also a tab sets both. Choosing `stats` or `rolls` leaves the tab alone. Choosing a tab sets both."
- [X] T005 [P] Update app/utils/theme.ts: add an exported `touchTarget` = `any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11` and include it in `btnPrimary`, `btnSecondary`, `btnSmall`, `btnDanger` and `btnDice`. Remove `opacity-0 group-hover:opacity-100` from `btnDice`; use `opacity-60 hover:opacity-100 focus-visible:opacity-100` and center the icon. Values must stay complete class strings.
- [X] T006 [P] Update app/root.tsx to `width=device-width, initial-scale=1, viewport-fit=cover`. In app/app.css add, outside any layer, `@media (any-pointer: coarse) { input, select, textarea { font-size: 16px; } }`. Do not disable zoom.
- [X] T007 Update app/hooks/useCharacterSheet.ts (depends on T004): replace the `activeTab` state with `{ section, activeTab }` starting at `stats` / `actions`, and expose `section`, `activeTab`, `selectSection` and `selectTab`. `selectSection` also scrolls the window to the top.

**Checkpoint**: the app behaves as before, except that dice buttons are visible and larger on touch devices.

---

## Phase 3: User Story 1 - Read the character sheet on a phone (Priority: P1) 🎯 MVP

**Goal**: Every section fits the screen and is reachable from a bottom bar.

**Independent Test**: At 360px wide, with the caster, find armor class, the Stealth bonus, a spell description, the equipment and the bonds without zooming or sideways scrolling.

### Tests for User Story 1

> Write these first and see them fail.

- [X] T008 [P] [US1] Create tests/e2e/layout.spec.ts: for widths 320, 360, 390, 768 and 1,024, both fixtures and every section, `expectNoOverflow` in view mode (SC-001). At 390 also check that name, current/max HP, AC and initiative are visible on opening without scrolling; that the bar and HP/AC stay visible after scrolling to the end; that the last item isn't hidden behind the bar; and that `aria-current` marks the open section. At 1,440 check that the four columns appear in the order physical stats, mental stats, tabs, roll history. Check that a change from 390×844 to 844×390 keeps the section. Repeat the 390 overflow check with the root font size doubled.

### Implementation for User Story 1

- [X] T009 [P] [US1] Create sheet component BottomNav.tsx per contracts/sheet-ui.md, "Bottom bar": `sm:hidden`, fixed to the bottom, padded by `env(safe-area-inset-bottom)`, five buttons with icon and label, `aria-current="page"` on the open one, and a More list that closes on choice, outside tap or Escape.
- [X] T010 [P] [US1] Create sheet component VitalsStrip.tsx, view mode only: `xl:hidden`, sticky at the top and padded by `env(safe-area-inset-top)`, showing current/max HP, temporary HP when above 0, AC, and initiative with its roll button. It takes values and callbacks as props.
- [X] T011 [US1] Rework app/routes/character-sheet.tsx (depends on T007, T009, T010):
  - Replace `grid-cols-12` with one column on phones, `sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]` on tablets and the current 2/2/5/3 split at `xl:`. Every column gets `min-w-0`.
  - On tablets both ability panels stack in the left column, tabs go right, and roll history goes below the tabs.
  - On phones hide every region but the open section, using classes such as `max-sm:hidden`, never by unmounting.
  - Hide the tab strip on phones and let it wrap on tablets. Move `80vh` / `400px` into `xl:` classes so that below desktop the page itself scrolls.
  - Reduce page padding on phones and add bottom padding equal to the bar plus the safe area.
- [X] T012 [P] [US1] Update sheet component CharacterSheetHeader.tsx so the name, details and button rows wrap at every width, long names break, and the edit-mode name field fits. Add a visible "Long rest" label to the moon button.
- [X] T013 [P] [US1] Update sheet component CombatStatsBar.tsx to wrap below desktop. Keep it visible below desktop for now, because it holds the only damage and healing controls until T026.
- [X] T014 [P] [US1] Update app/components/SpellEntry.tsx: on phones the collapsed row puts the name on line one, and time, range, hit/DC and effect on line two. Notes are hidden on phones, since the expanded view already repeats them. The expanded details become one column at 320px.
- [X] T015 [P] [US1] Update sheet component SpellsTab.tsx: the header wraps, and view mode with spells of two or more levels gets a row of level buttons that scroll to each group, with a scroll margin that clears the strip.
- [X] T016 [P] [US1] Update sheet components InventoryTab.tsx (coins wrap to fit 320px), FeaturesTab.tsx and BackgroundTab.tsx (long words break, no fixed widths).
- [X] T017 [P] [US1] Update sheet component RollHistoryInlinePanel.tsx: move the fixed height into `xl:` classes, and let the custom roll field shrink.

**Checkpoint**: T008 passes. The sheet can be read on phones and tablets.

---

## Phase 4: User Story 2 - Roll dice by touch (Priority: P1)

**Goal**: Every roll is visibly tappable, and its result appears at once in any section.

**Independent Test**: On a phone, roll initiative, an ability check, a save, a skill, an attack and damage, seeing each control beforehand and each result without leaving the section.

### Tests for User Story 2

- [X] T018 [P] [US2] Create tests/e2e/play.spec.ts on an emulated touch phone: all 26 roll controls of the ranger have opacity above 0 (SC-002); from every section a skill, save and attack take at most 3 taps (SC-004); the toast shows name, total and breakdown, is replaced by a newer roll, closes on tap and after 6 seconds; a roll from another player (mocked `/api/rolls`) reaches the history without a toast; a custom `2d6+3` works. On desktop, "Roll Dexterity Check" is visible.
- [X] T019 [P] [US2] Create tests/e2e/touch.spec.ts: `smallControls` is empty in every section in view mode, for both fixtures, at 320 and 390 (SC-003), and at 1,440 with touch enabled.

### Implementation for User Story 2

- [X] T020 [US2] Create sheet component RollToast.tsx per contracts/sheet-ui.md, "Roll toast" (`xl:hidden`, `role="status"`, under the strip, 6 seconds). Add `latestRoll` and `dismissLatestRoll` to app/hooks/useCharacterSheet.ts, set only in `addRoll`. Render it in app/routes/character-sheet.tsx.
- [X] T021 [P] [US2] Update sheet component AbilityCardsPanel.tsx so every roll button and row reaches 44px on touch devices without overflowing 320px, and give each roll button an `aria-label` matching its title.
- [X] T022 [P] [US2] Update sheet component ActionsTab.tsx: 44px bonus damage buttons; each feature's `condition` written as text below the buttons as well as in the tooltip; the option picker opens in place on phones so it can't leave the screen.
- [X] T023 [P] [US2] Update app/components/SpellEntry.tsx (row and roll buttons), the level buttons and slot controls in sheet component SpellsTab.tsx, the hit die button and picker in LeftStatsPanel.tsx, and the controls in RollHistoryInlinePanel.tsx to use `touchTarget`. In SpellsTab.tsx the slot and sorcery circles get `any-pointer-coarse:pointer-events-none`, `tabIndex={-1}` and `aria-hidden`, while − and + get `aria-label`s. `smallControls` ignores elements that can't receive taps.

**Checkpoint**: T018 and T019 pass. **US1 and US2 together are the first releasable version.**

---

## Phase 5: User Story 3 - Track hit points and resources during combat (Priority: P2)

**Goal**: Damage, healing, temporary HP, slots, hit dice and long rest, one-handed from any section.

**Independent Test**: On a phone, take 7 damage, heal 3, set 5 temporary HP, spend a slot and take a long rest; each value is right.

### Tests for User Story 3

- [X] T024 [P] [US3] Create tests/playChanges.test.ts for every function in data-model.md, "Changes made in play": temporary HP absorbs first; current HP stops at 0; healing stops at the maximum; long rest clears "temporary HP, spent hit dice, used slots and used sorcery points"; slots and points "stay between 0 and the character's total"; and "an amount that is blank, zero or negative changes nothing". Inputs are never mutated.
- [X] T025 [P] [US3] Create tests/e2e/hit-points.spec.ts: the independent test above; damage from every section in at most 3 taps plus typing (SC-005); applying clears the amount and closes the panel; declining the long rest or clear history dialog changes nothing; whole-number fields have `inputmode="numeric"`.

### Implementation for User Story 3

- [X] T026 [US3] Create app/utils/playChanges.ts and use it in app/hooks/useCharacterSheet.ts for damage, healing, temporary HP, long rest, hit dice, slots and sorcery points, each as a single state update. Route them all through one `applyPlayChange(change)` function, which US5 extends.
- [X] T027 [US3] Add the HP panel to sheet component VitalsStrip.tsx per contracts/sheet-ui.md: opens directly under the strip, focuses the amount, Heal and Damage disabled until it is above 0, plus temporary HP and Close. Then hide CombatStatsBar.tsx below desktop in view mode.
- [X] T028 [P] [US3] Add `window.confirm` with the exact texts from contracts/sheet-ui.md, "Confirmations", to long rest in sheet component CharacterSheetHeader.tsx and to clearing in RollHistoryInlinePanel.tsx.
- [X] T029 [P] [US3] Add `inputMode="numeric"` to HP, temporary HP and AC fields in sheet component CombatStatsBar.tsx, ability scores in AbilityCardsPanel.tsx, coins in InventoryTab.tsx and class level in FeaturesTab.tsx. Do **not** add it to bonus/penalty fields, which need a minus sign.

**Checkpoint**: T024 and T025 pass.

---

## Phase 6: User Story 5 - Keep the character after a reload (Priority: P2)

**Goal**: The last character comes back with its latest saved state.

**Independent Test**: Open a character, take damage, spend a slot and reload; the sheet returns with both changes.

### Tests for User Story 5

- [X] T030 [P] [US5] Create tests/characterStore.test.ts with a fake storage, covering every row of both tables in contracts/character-store.md, including storage whose getter throws and a full storage. For `parseCharacter`, check data-model.md's rules: "an object with a non-empty `characterName`"; old single-class files converted; missing or wrongly typed `attacks`, `cantrips`, `spells`, `features` become `[]` and missing `skills`, `savingThrows` become `{}`; unknown fields kept.
- [X] T031 [P] [US5] Create tests/e2e/restore.spec.ts: 20 changes each followed by a reload (SC-008); unsaved edits dropped while a slot spent during editing is kept; Cancel keeps damage taken before Edit; going back shows "Reopen {name}" with the latest values, and a reload there stays on the generator; importing another character replaces the stored one; of two tabs, the one changed last wins; damaged and blocked storage show the right message and the app still works; the API key is never in storage.

### Implementation for User Story 5

- [X] T032 [P] [US5] Create app/utils/characterStore.ts per contracts/character-store.md, with keys `dnd-creator:last-character` (`version: 1`, `savedAt`, `character`) and `dnd-creator:last-view` (`sheet` or `generator`; a missing value counts as `generator`). No function throws.
- [X] T033 [P] [US5] Create app/components/StorageNotice.tsx: a dismissible message, shown at most once per visit, with the two texts from the contract.
- [X] T034 [US5] Update app/hooks/useCharacterGenerator.ts (depends on T032): read the store in an effect after the first render, reopen the sheet if the view was `sheet`, expose `commitCharacter`, `reopenLast` and the notice state, write the view when the sheet opens, on going back and when a level-up starts, and use `parseCharacter` for imports. Opening without a change writes nothing.
- [X] T035 [US5] Update app/routes/character-generator.tsx (depends on T033, T034): show the notice on both views and the "Reopen {name}" button above the form.
- [X] T036 [US5] Update app/hooks/useCharacterSheet.ts (depends on T026, T034): use the existing `startEditing` / `saveEditing` / `cancelEditing` and `beforeEdit` copy (added on `master` by spec 005) as the snapshot in data-model.md's transition table, clearing it on save and cancel; make `applyPlayChange` update the snapshot too while editing; call `onCommit(snapshot ?? character)` whenever that value changes; use `parseCharacter` for imports. Wire these through app/routes/character-sheet.tsx and sheet component CharacterSheetHeader.tsx.

**Checkpoint**: T030 and T031 pass.

---

## Phase 7: User Story 4 - Generate or import a character on a phone (Priority: P2)

**Goal**: The generator page is comfortable on a phone.

**Independent Test**: On a phone, answer a follow-up question during generation, then go back and import a file.

### Tests for User Story 4

- [X] T037 [P] [US4] Create tests/e2e/generator.spec.ts with `/api/character` mocked: at 320 and 390 Generate is above Import and both are full-width; the progress state is on screen while waiting; a finished reply opens the sheet; `smallControls` is empty and nothing overflows; importing from the page works. Start a level-up from the sheet, answer a mocked follow-up question and reach the updated sheet.

### Implementation for User Story 4

- [X] T038 [P] [US4] Update app/components/PromptInput.tsx: stack the buttons at full width on phones with Generate first, scroll Generate into view when loading starts, and set `accept=".json,application/json"`.
- [X] T039 [P] [US4] Update app/components/ClarificationPanel.tsx, ModelSelect.tsx, ApiKeyInput.tsx and LevelUpIndicator.tsx for 44px touch areas and no overflow at 320px.
- [X] T040 [US4] Reduce the padding and heading size on phones in app/routes/character-generator.tsx (after T035).

**Checkpoint**: T037 passes.

---

## Phase 8: User Story 6 - Edit and export on a phone (Priority: P3)

**Goal**: Full editing and export on a phone, out of the way during play.

**Independent Test**: On a phone, rename the character, add a weapon and a spell, save, and export both file types.

### Tests for User Story 6

- [X] T041 [P] [US6] Create tests/e2e/edit-export.spec.ts at 390: the independent test above, checking that both downloads arrive and the JSON re-imports; Save and Cancel visible after scrolling to the end of every section; every edit field has an accessible name; every control that is on the desktop sheet can be reached on the phone (SC-007); and rotation keeps unsaved edits. Extend tests/e2e/layout.spec.ts and tests/e2e/touch.spec.ts to run in edit mode at all their widths.

### Implementation for User Story 6

- [X] T042 [P] [US6] Create sheet component SheetMenu.tsx (`sm:hidden`): Edit, Level Up (disabled with its reason at level 20), PDF edition, Export PDF, Export JSON, Import JSON, Back to generator, as text labels; closes on choice (except the PDF edition), outside tap or Escape.
- [X] T043 [US6] Use SheetMenu in sheet component CharacterSheetHeader.tsx and hide the button row on phones (`max-sm:hidden`), keeping a single hidden file input with `accept=".json,application/json"`. Label the two JSON buttons so export and import can be told apart.
- [X] T044 [US6] In edit mode show Save and Cancel in sheet component VitalsStrip.tsx in place of the vitals, and show the CombatStatsBar.tsx edit fields below desktop, wrapped to fit.
- [X] T045 [P] [US6] Fit the edit forms in sheet components ActionsTab.tsx and SpellsTab.tsx to 320px, give every field that has only a placeholder a visible label, and give delete buttons an `aria-label` and 44px area.
- [X] T046 [P] [US6] Fit the edit fields in sheet components AbilityCardsPanel.tsx, InventoryTab.tsx, FeaturesTab.tsx and BackgroundTab.tsx, with a 44px label area around each checkbox and an accessible name on every field.
- [X] T047 [US6] In `exportToPDF` and `exportToJSON` in app/hooks/useCharacterSheet.ts, share one download helper that releases the file URL after a delay (at least 10 seconds) instead of immediately.

**Checkpoint**: T041 passes, and layout and touch tests pass in both modes.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T048 Make the browser tests block merges: append `pnpm test:e2e` to `check` in package.json after `build:obr`, and add matching steps to the existing `ci` job in .github/workflows/ci.yml in the same order (`pnpm exec playwright install --with-deps chromium`, then `pnpm test:e2e`). Keeping them in the `ci` job means the branch protection rule needs no change.
- [X] T049 [P] Update README.md: phone, tablet and desktop support; the bottom bar; restoring the last character, its one-character limit and that Safari may clear it after about 7 days, so export is the backup; the `pnpm test:e2e` row and one-time browser install; and tick or remove "Character sheet persistence" under Future Enhancements.
- [X] T050 Run `pnpm check` and specs/006-mobile-friendly-ui/quickstart.md steps 1–3. Fix anything that fails.
- [ ] T051 Run quickstart.md step 4 on a real iPhone and a real Android phone, and record results in a new `## Real-phone results` table in specs/006-mobile-friendly-ui/quickstart.md. *Needs a person with the phones, before merging.*
- [ ] T052 Run the 5-player trial in quickstart.md step 5 (SC-006) and record the results in the same file. *Needs people; can follow the merge.*

---

## Implementation notes

- T004: `selectTab` was dropped, because choosing a tab and choosing its section turned out to be the same operation.
- T013: the stories were built together, so the temporary combat bar below desktop was skipped.
- T034: blocked storage is reported when a character can't be saved, not on an empty first visit.
- T045: spells and cantrips now share one edit form, SpellEditForm.tsx.

---

## Dependencies & Execution Order

### Phases

- **Setup (1)** → everything that has browser tests.
- **Foundational (2)** → US1, US2, US3, US6.
- **US1** → US2 (toast sits under the strip), US3 (HP panel lives in the strip) and US6 (Save/Cancel in the strip).
- **US3** → T036 of US5 (`applyPlayChange`).
- **US5** → US4 only for T040, which edits the same file as T035.
- **US6** → after US3, and after US5 for the new save and cancel behavior.
- **Polish (9)** → after every story being released. T048 can move up to right after US2 to protect the first release.

```text
Setup → Foundational → US1 → US2 ─ first release
                        └──→ US3 → US5 → US6 → Polish
                                     └→ US4 ──┘
```

### Within a story

Tests first and failing, then pure functions, then components, then wiring.

### Files edited by several tasks (never in parallel)

- app/hooks/useCharacterSheet.ts: T007, T020, T026, T036, T047
- app/routes/character-sheet.tsx: T011, T020, T036
- CharacterSheetHeader.tsx: T012, T028, T036, T043
- VitalsStrip.tsx: T010, T027, T044
- SpellsTab.tsx: T015, T023, T045

## Parallel Examples

- **Foundational**: T004, T005 and T006 together, then T007.
- **US1**: T008, T009, T010, T012, T013, T014, T015, T016 and T017 together, then T011.
- **US2**: T018, T019, T021, T022 and T023 together; T020 on its own.
- **US3**: T024, T025, T028 and T029 together; T026, then T027.
- **US5**: T030, T031, T032 and T033 together, then T034, T035, T036.
- **US4**: T037, T038 and T039 together, then T040.
- **US6**: T041, T042, T045 and T046 together, then T043, T044, T047.

## Implementation Strategy

**First release (US1 + US2, both P1)**: T001–T023, plus T048. The sheet can be read and every roll tapped. US1 alone can be demonstrated, but rolling is the main thing players do at the table.

**Then one story at a time**: US3 (hit points), US5 (restore), US4 (generator), US6 (editing). Each ends with `pnpm check`, `pnpm test:e2e` and a commit.

**Before merging any release**: T050 and T051 for the parts it contains.
