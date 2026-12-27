---

description: "Task list for Play Style Suggestion"
---

# Tasks: Play Style Suggestion

**Input**: Design documents from `/specs/005-play-style-suggestion/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because the plan and quickstart step 1 call for them. They run in Vitest's node environment with `fetch` stubbed. No test may reach openrouter.ai or dnd5eapi.co.

**Organization**: Tasks are grouped by user story and ordered by priority, so Story 4 (P2) comes before Story 3 (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US4 from spec.md
- Paths are from the repository root

---

## Phase 1: Setup

- [ ] T001 Run `pnpm install`, then `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists.

---

## Phase 2: Foundational (Blocking Prerequisites)

- [ ] T002 Add `playStyle?: string;` to `CharacterData` in app/types/character.ts, after `flaws`. Add a one-line comment: advice on playing the current build; absent on older characters.
- [ ] T003 Add a non-exported helper `toPlayStyle(v: unknown): string` to app/utils/characterDraft.ts. It returns the trimmed text when `v` is a string, and `''` for anything else. Do **not** add `playStyle` to `STRING_FIELDS` (research R4).

**Checkpoint**: the type and helper exist, and nothing uses them yet.

---

## Phase 3: User Story 1 - See how to play a new character (Priority: P1) 🎯 MVP

**Goal**: a new character's sheet opens with a play style written for that build.

**Independent Test**: generate a martial, a caster and a multiclass character. Each sheet opens with a Play Style section covering combat role, a typical turn and strengths outside combat.

### Tests for User Story 1

Write these first and confirm they fail.

- [ ] T004 [US1] Add a `playStyle` string as the last key of `rangerDraft` in tests/fixtures/drafts.ts, using the example text in contracts/ai-replies.md. `wizardDraft` spreads `rangerDraft`, so give it its own text that names Fire Bolt and Fireball.
- [ ] T005 [P] [US1] Extend `describe('completeDraft')` in tests/characterDraft.test.ts. Cover:
  - text with spaces around it is trimmed and copied;
  - when `playStyle` is missing, `''`, `'   '`, `42` or `{ role: 'x' }`, the result does not have the property `playStyle`.
- [ ] T006 [P] [US1] Extend `describe('POST /api/character: new character')` in tests/api.character.test.ts. Cover:
  - `content.playStyle` equals the draft's text, with exactly one OpenRouter call;
  - the system message sent contains `"playStyle"`;
  - a draft without `playStyle` still answers 200.
- [ ] T007 [P] [US1] Create tests/playStyleSection.test.ts. Render `PlayStyleSection` with `renderToStaticMarkup` from `react-dom/server` and `createElement` (research R7). For view mode, cover:
  - text shows the "Play Style" heading and the full text;
  - `undefined`, `''` and `'  '` each render an empty string;
  - `<b>x</b>` in the text is escaped.

### Implementation for User Story 1

- [ ] T008 [P] [US1] In `buildNewCharacterSystemPrompt()` in app/utils/characterPrompt.ts, add `"playStyle": string` as the last key of the JSON shape, after the coins. Put the shared rules in a `PLAY_STYLE_RULES` constant next to `SPELL_RULES`, and include it in the prompt:
  - one paragraph of at most 120 words, with no line breaks, addressed to the player as "you";
  - covers combat role, a typical turn in combat, and strengths outside combat;
  - names only features, spells, cantrips and attacks the character has;
  - for more than one class, explains how to use them together.
  
  For new characters only, also say to follow any way of playing the player asked for.
- [ ] T009 [P] [US1] In `completeDraft` in app/utils/characterDraft.ts, set `playStyle` from `toPlayStyle(draft.playStyle)` only when it is non-empty. Otherwise leave the property off the character. Depends on T003.
- [ ] T010 [P] [US1] Create app/components/character-sheet/PlayStyleSection.tsx, following contracts/sheet-ui.md. Props: `playStyle?: string`, `isEditing: boolean`, `onChange: (value: string) => void`. For now, build the view state:
  - return `null` when the trimmed text is empty;
  - leave `isEditing` and `onChange` out of the destructured props until T027 uses them, or lint fails;
  - otherwise show an `h3` "Play Style" with the class `text-lg font-bold ${headingText}`, then the text with `bodyText` and `whitespace-pre-line`.
- [ ] T011 [US1] Render `<PlayStyleSection>` as the first child of the outer `div` in app/components/character-sheet/ActionsTab.tsx, with `onChange={(v) => handleCharacterChange('playStyle', v)}`. Depends on T002 and T010.

**Checkpoint**: `pnpm test` passes, and new characters show a play style. This is the MVP.

---

## Phase 4: User Story 2 - Play style keeps up with level-ups (Priority: P2)

**Goal**: a level-up rewrites the play style for the new build.

**Independent Test**: send a level-up to `/api/character`. The returned character has the new play style, or the old one if the reply had none.

### Tests for User Story 2

Write these first and confirm they fail.

- [ ] T012 [US2] Add a top-level `playStyle` string after `remove` in `levelUpChange` in tests/fixtures/drafts.ts. Its text should name Sneak Attack.
- [ ] T013 [P] [US2] Extend `describe('applyLevelUp')` in tests/characterDraft.test.ts. Cover:
  - a top-level `playStyle` replaces the existing text;
  - `set.playStyle` is used when the top-level value is missing;
  - the top-level value wins when both are present;
  - a missing, `''` or non-string value, at either level, keeps the existing text;
  - a character without a play style gains one.
- [ ] T014 [P] [US2] Extend the level-up tests in tests/api.character.test.ts. Cover:
  - `content.playStyle` equals the change set's text;
  - the level-up system message contains `"playStyle"`;
  - a character in the old single-class format (`withoutClasses()` plus `class: 'Ranger'`, `subclass: 'Hunter'` and `level: '3'`, with no `playStyle`) answers 200 and gains the new play style;
  - the clarification test still passes unchanged.

### Implementation for User Story 2

- [ ] T015 [P] [US2] In `buildLevelUpSystemPrompt()` in app/utils/characterPrompt.ts, add `"playStyle": string` as a top-level key after `remove`, and include `PLAY_STYLE_RULES`. State that `playStyle` is always included and is written for the character after the level-up, as an exception to "Leave out every field that doesn't change". A clarification must not include it. Also say to keep the approach of the existing play style unless the level-up request changes it. Depends on T008.
- [ ] T016 [P] [US2] In `applyLevelUp` in app/utils/characterDraft.ts, take `toPlayStyle(change.playStyle) || toPlayStyle(set.playStyle)` and assign it to `merged.playStyle` only when it is non-empty. Keep `playStyle` out of `SETTABLE`. Depends on T003.

**Checkpoint**: level-ups sent to the API refresh the play style. Players can reach this after Phase 5.

---

## Phase 5: User Story 4 - Start a level-up from the sheet (Priority: P2)

**Goal**: a Level Up button on the sheet starts the existing level-up flow on the free models, using the character as shown.

**Independent Test**: import a level 2 character with the paid model selected, change its hit points, and press Level Up. The free models are selected, and the level 3 sheet is built from the changed character.

### Tests for User Story 4

Write these first and confirm they fail.

- [ ] T017 [P] [US4] Create tests/levelUpButton.test.ts. Render `CharacterSheetHeader` to static HTML with `sampleCharacter`, `fileInputRef: { current: null }` and `vi.fn()` for the callbacks. Cover:
  - view mode shows an enabled "Level Up" button;
  - edit mode doesn't show it;
  - with no `onLevelUp`, it isn't shown;
  - one class at level 20, and two classes at 10 each, show it disabled with "Maximum level reached";
  - level 19 shows it enabled.
- [ ] T018 [P] [US4] Create tests/levelUpStart.test.ts for `levelUpStart` (research R11). Cover:
  - `modelId` is `'free'`, and `findModelOption` gives it `cost: 'free'`;
  - the prompt is "Level up 1 level of Ranger" for `sampleCharacter`;
  - a multiclass character uses its first class;
  - an old character with only the `class` field uses that class.

### Implementation for User Story 4

- [ ] T019 [P] [US4] Create app/utils/levelUpStart.ts exporting `levelUpStart(character: CharacterData): { prompt: string; modelId: ModelId }`. Move the request text there from `startLevelUp`, including its "your class" fallback, and return `DEFAULT_MODEL_ID` as the model.
- [ ] T020 [P] [US4] In app/components/character-sheet/CharacterSheetHeader.tsx, read the existing `onLevelUp` prop and show a "Level Up" button directly after Edit, in view mode only and only when `onLevelUp` is given. Use `btnSecondary` and a lucide-react icon such as `ArrowUp`. When `calculateTotalLevel(character) >= 20`, disable it and show "Maximum level reached" beside it.
- [ ] T021 [US4] In app/hooks/useCharacterGenerator.ts, apply the flow in contracts/level-up-ui.md. Depends on T019.
  - **Start:** `startLevelUp(character)` sets the prompt and model from `levelUpStart(character)`. It also calls `setCharacterData(character)` and `setClarificationText('')`.
  - **Stop a request:** keep an `AbortController` for the running request in a ref, and pass its signal to `fetch`. Add `stopRequest()`, which aborts it, clears the ref and calls `setLoading(false)`. A stopped request must show no alert and set no state, including in `finally`, so it can't clear the loading state of a newer request (research R10).
  - **End:** a private `endLevelUp()` clears the level-up character, messages, clarification, clarification text and prompt. Call it after a successful level-up.
  - **Cancel:** `handleCancelLevelUp()` calls `stopRequest()`, `endLevelUp()` and `setShowSheet(true)`.
  - **Import:** in `importFromJSON`, once a valid file has loaded, call `stopRequest()`, and call `endLevelUp()` if a level-up is in progress. An invalid file stops nothing.
  - **Retry:** when a clarification arrives, add to the earlier messages only if this request sent a `clarificationAnswer`. Otherwise start the list again with the first user message and this reply.
  - **Failure:** leave the character unchanged and stay in level-up mode.
- [ ] T022 [US4] In app/routes/character-sheet.tsx, change the `onLevelUp` prop to `(character: CharacterData) => void`. Pass the header `onLevelUp ? () => onLevelUp(sheet.character) : undefined`. Depends on T020.
- [ ] T023 [US4] In app/routes/character-generator.tsx, pass `onLevelUp={startLevelUp}`. Depends on T021 and T022.
- [ ] T024 [US4] Check the flow in a real browser, with or without an OpenRouter key. Run `pnpm dev` and drive it with a throwaway Playwright script that stubs `/api/character`. Keep the script outside the repository and add no dependency. Depends on T023. Fix any failure in app/hooks/useCharacterGenerator.ts or the routes. Confirm that:
  - after the paid model was selected, Level Up selects Free and the request sends `model=free`;
  - choosing the paid model sends it for that level-up and its follow-up answer;
  - `existingCharacter` in the request has the edits made on the sheet, and a file imported on the sheet;
  - Cancel reopens the sheet with those edits;
  - Cancel during a request that never answers reopens the sheet with no error, and a late reply changes nothing;
  - importing a file during a request opens that character, and a late reply changes nothing;
  - after a failed follow-up answer, submitting again sends no `messages`.

**Checkpoint**: players can level up from the sheet. With Phase 4 done, the play style changes too.

---

## Phase 6: User Story 3 - Edit and keep the play style (Priority: P3)

**Goal**: players can write, change and clear the play style, and it is saved with the character file.

**Independent Test**: edit the text, export, reload and import. The edited text appears.

### Tests for User Story 3

Write these first and confirm they fail, apart from the migration check, which should pass already.

- [ ] T025 [P] [US3] Extend tests/playStyleSection.test.ts for edit mode. Cover:
  - a `textarea` holding the text, with the accessible name "Play Style";
  - an empty `textarea` when there is no play style.
- [ ] T026 [P] [US3] Extend tests/characterMigration.test.ts. Cover:
  - `playStyle` survives `migrateCharacterData` after a `JSON.stringify` and `JSON.parse` round trip, for both the current shape and `withoutClasses()`;
  - a character without the field loads without gaining one.

### Implementation for User Story 3

- [ ] T027 [US3] Add the edit state to app/components/character-sheet/PlayStyleSection.tsx: when `isEditing`, always show the heading and a full-width `textarea` (`textareaBase`, `min-h-32`, `aria-label="Play Style"`) with `value={playStyle ?? ''}` that calls `onChange`. Depends on T010 and T025.

**Checkpoint**: all four stories work.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T028 [P] Update README.md: mention Play Style under the Actions tab, and add a Level Up step after "Save your changes" that says level-ups start on the free models.
- [ ] T029 [P] Add a note under FR-012 in specs/003-model-selection/spec.md: feature 005 (FR-016) replaces the level-up part of this rule.
- [ ] T030 Run `pnpm check` as defined in package.json and fix anything this feature broke.
- [ ] T031 Run steps 2, 5 and 6 of specs/005-play-style-suggestion/quickstart.md in the running app. *Needs an OpenRouter key and network access.* Without a key, do step 5 with an imported character file, and report which parts were not checked with a real model.
- [ ] T032 Run steps 3 and 4 of specs/005-play-style-suggestion/quickstart.md, and add the results as a `## Results` table at the end of that file. *Needs an OpenRouter key and network access.* If a target is missed, adjust `PLAY_STYLE_RULES` in app/utils/characterPrompt.ts and measure again, then run `pnpm check` again.

---

## Dependencies & Execution Order

```text
Phase 1 → Phase 2 → US1 (Phase 3) ─┬─► US2 (Phase 4) ─┐
                 │                 └─► US3 (Phase 6) ─┼─► Phase 7
                 └───────────────────► US4 (Phase 5) ─┘
```

- **US1** needs only Phase 2.
- **US2** needs T008 from US1, for the shared prompt rules.
- **US3** needs T010 and T011 from US1, for the section it makes editable.
- **US4** needs nothing from the other stories, but players see US2 only once US4 is in. Release them together.
- Within a story, write the tests first, then the implementation.

**Shared files**: these tasks edit the same file, so don't run them at the same time.

| File | Tasks |
|---|---|
| tests/fixtures/drafts.ts | T004, T012 |
| tests/characterDraft.test.ts | T005, T013 |
| tests/api.character.test.ts | T006, T014 |
| tests/playStyleSection.test.ts | T007, T025 |
| app/utils/characterDraft.ts | T003, T009, T016 |
| app/utils/characterPrompt.ts | T008, T015 |
| PlayStyleSection.tsx | T010, T027 |

## Parallel Examples

- **US1**: after T004, write T005, T006 and T007 together. Then do T008, T009 and T010 together, followed by T011.
- **US2**: after T012, write T013 and T014 together, then do T015 and T016 together.
- **US4**: T017 and T018 together, then T019 and T020 together, then T021 to T024 in order.
- **US3**: T025 and T026 together, then T027.
- **Across stories**: US4 can run alongside US1.

## Implementation Strategy

1. **MVP**: Phases 1–3. New characters get a play style. Stop and check it.
2. **Level-ups**: Phases 4 and 5, released together.
3. **Editing**: Phase 6.
4. **Finish**: Phase 7. T031 and T032 are the only tasks that need an OpenRouter key.
