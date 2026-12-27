---

description: "Task list for Play Style in PDF and JSON Files"
---

# Tasks: Play Style in PDF and JSON Files

**Input**: Design documents from `/specs/007-play-style-export/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included, because the plan and quickstart step 1 call for them. No test may reach an outside service.

**Organization**: Tasks are grouped by user story, in priority order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US3 from spec.md
- Paths are from the repository root

---

## Phase 1: Setup

- [X] T001 Run `pnpm install`, then `pnpm check` as defined in package.json. Confirm it passes before any change, and note any failure that already exists.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: catch any change to PDFs without a play style, and make text measuring fast enough for the rest.

- [X] T002 In tests/pdfTemplates.test.ts, add a snapshot test of today's output, and commit its snapshot **before changing any app file**. Fill both editions with `sampleCharacter` as it is, and with `sampleCaster` minus its `playStyle` and with 0, 5, 8, 12, 16, 20 and 30 class features of about 240 characters each. Add one case where a feature has an 80-character word. Make each case its own test with `it.each`, because Vitest stops a test after 5 seconds. The text must be the same on every run. Record the page count, plus the text and font size of every multi-line text field. Later tasks must not update this snapshot.
- [X] T003 Add tests for `wrapText` to tests/pdfPlayStyle.test.ts. They fail until T004:
  - it returns the same lines as pdf-lib's `layoutMultilineText` for a few hundred generated texts (fixed seed), at sizes 6, 7.5, 9 and 11 and widths 165, 180, 354 and 504. Include double spaces, blank lines, trailing spaces, non-breaking spaces and accented letters;
  - include some words wider than the line. The lines still match pdf-lib's, and `tooWide` is true for those texts only.
- [X] T004 In app/utils/characterPdf.server.ts, add and export `wrapText(text: string, font: PDFFont, size: number, width: number): { lines: string[]; tooWide: boolean }` (research R4), and use it in `fits`:
  - split on `\n`. An empty paragraph is one empty line;
  - build each line from the start. Break only at white space, and stop at the first part whose width is not **strictly less** than `width`;
  - trim what is left after each break. If only white space was left, that adds one empty line, as in pdf-lib;
  - if even the first word doesn't fit, put it and the rest of its paragraph on one line, as pdf-lib does, and set `tooWide` to true. Then go on with the next paragraph;
  - in `fits`, the line height is `font.heightAtSize(fontSize) * 1.2`. Don't call pdf-lib's `layoutMultilineText` any more, not even for wide words: that made one export take 9 seconds.
- [X] T005 In app/utils/characterPdf.server.ts, move the size search out of `fillTextBox` into `layoutInBoxes(field, continuation, text, font, minFirst = 0)`. It returns `{ first, rest, size }`, or null when the text doesn't fit in full:
  - keep today's order: one box from 9 down to 7.5; then both boxes from 9 down to 6, or one box from 7 down to 6 when there is no second box;
  - when both boxes are used, skip a size if `first` is shorter than `minFirst`;
  - on null, `fillTextBox` shortens the text exactly as it does today.

  Run `pnpm test`: the T002 snapshot must pass unchanged.

**Checkpoint**: PDFs are the same as before, only faster to make.

---

## Phase 3: User Story 1 - Play style on the printed sheet (Priority: P1) 🎯 MVP

**Goal**: both PDF editions print the play style, and nothing printed today is lost.

**Independent Test**: export one character in both editions. Each PDF shows "Play Style" with the full text, and everything printed before is still there.

### Tests for User Story 1

> Write these first, and confirm they fail.

- [X] T006 [P] [US1] Extend tests/pdfFieldMapping.test.ts, for both mappings:
  - `Play Style` holds the text, trimmed at both ends, with inner line breaks kept;
  - text over 2,000 characters is cut between words and ends in "…", at 2,001 characters or fewer;
  - the key is absent when `playStyle` is missing or `'  \n'`;
  - every other entry is the same with and without a play style.
- [X] T007 [P] [US1] Create tests/pdfPlayStyle.test.ts, for both editions (the check of the template's fields goes in tests/pdfTemplates.test.ts):
  - neither template has a field called `Play Style`, and the "has every field the mapping writes" test skips only that key;
  - **fits:** with 5 features, the first features box starts with `Play Style: ` and the whole text. A blank line and the features follow, and the page count is unchanged;
  - **no features:** the box holds only the labelled play style;
  - **doesn't fit:** with 30 features, every form field has the same text and size as without a play style, and there is one more page;
  - **nothing lost:** for `sampleCharacter`, and for `sampleCaster` with 0, 5, 8, 12, 16, 20 and 30 features, with 120-word and 2,000-character play styles, one of the two results above holds, and no font size is below 6. Make each case its own test with `it.each`;
  - **extra page text:** `layoutExtraPages` returns the character's name first, then "Play Style", then every word of the play style in order. Check 120 words, 2,000 characters, a 100-character word, 200 one-word lines, and both a 100-character word and a 255-character name made of `@`, the widest character. No line is wider than the page's margins allow, and none is below the bottom margin;
  - **original sheet:** when the play style shares the box, all of it is in `Features and Traits`, none in `Feat+Traits`;
  - a play style with a 100-character word goes on the extra page;
  - 200 one-word lines need more than one extra page;
  - a value that is blank or not text gives the same result as none, and anything after 2,001 characters is ignored;
  - 2,000 characters in one paragraph takes under 3 seconds (SC-006), with 26 features, and with 8 features of which one has an 80-character word.
- [X] T008 [P] [US1] Extend tests/api.pdf.test.ts:
  - a character's play style goes through the link and is in the PDF, in both editions;
  - `Šōren 龍` in a play style prints as `Šoren ?`;
  - add a 2,000-character play style to the "every long field full" test. It still passes;
  - `buildSheetLink` returns the play style in the link and `playStyleLeftOut: false` normally. With `CompressionStream` stubbed as undefined and fields that fit only without the play style, it returns a link without it and `playStyleLeftOut: true`. When the fields don't fit either way, it throws today's error.

### Implementation for User Story 1

- [X] T009 [US1] In app/utils/pdfLink.ts, add:
  - `PLAY_STYLE_FIELD = 'Play Style'`, with a comment that it is not a template field and the server places it;
  - `MAX_PLAY_STYLE_LENGTH = 2000`;
  - `buildSheetLink(edition, characterName, fields): Promise<{ link: string; playStyleLeftOut: boolean }>`. It calls `buildPdfLink`. If that throws and there is a play style, it tries once more without it (research R6). Leave `buildPdfLink` and the 13,000 limit as they are.
- [X] T010 [US1] In app/utils/pdfFieldMapping.ts, set `PLAY_STYLE_FIELD` in `mapCharacterToPDF` and `mapCharacterToPDF2024` to `cap(character.playStyle?.trim(), MAX_PLAY_STYLE_LENGTH)`, through one shared helper. Leave the key out when the result is empty. Depends on T009.
- [X] T011 [US1] In app/utils/characterPdf.server.ts, add the extra page as two functions (research R3). Depends on T004:
  - `layoutExtraPages(name, text, font, pageSize)`, exported for the tests, returns for each page its lines with their text, size and position;
  - `drawExtraPages` adds those pages at the end of the PDF and draws the lines, with the same font as the form;
  - pages are the same size as page 1, with 54-point margins;
  - the character's name comes first (`Name` for 2024, `CharacterName` for the original, through `toPrintable`), then "Play Style", both at 16 points, then the text at 11 points;
  - lines come from `wrapText`. First add a space after every 40 characters of an unbroken run in the text, and after every 30 in the name, which is larger, so that no line is too wide;
  - start another page when a line would cross the bottom margin.
- [X] T012 [US1] In app/utils/characterPdf.server.ts, place the play style before the field loop, following the placement chart in specs/007-play-style-export/data-model.md. Depends on T004, T005, T009 and T011:
  - take the entry only if it is a string, keep at most `MAX_PLAY_STYLE_LENGTH + 1` characters, and pass it through `toPrintable`. Stop here if it is blank;
  - combine `Play Style: <text>`, a blank line and the features. Leave out the blank line when there are no features;
  - use the features boxes if `wrapText` doesn't report `tooWide` for the labelled play style at 9 points in the first box's inner width (the same padding as `fits`), and `layoutInBoxes` returns a result for the combined text. For the original sheet, pass the labelled play style's length as `minFirst`; for 2024, pass 0;
  - write that layout's `first`, `rest` and `size` straight into the two boxes with `setText`, and skip the first box in the field loop, so that it isn't laid out again;
  - otherwise leave the features value alone and call `drawExtraPages`;
  - don't change the caller's `values` object.
- [X] T013 [US1] In `exportToPDF` in app/hooks/useCharacterSheet.ts, use `buildSheetLink` in place of `buildPdfLink`. After starting the download, if `playStyleLeftOut` is true, show with `alert`: "The play style was left out of this PDF because this browser can't send that much text. A newer browser can include it." Depends on T009.

  Add a test to tests/e2e/edit-export.spec.ts: remove `CompressionStream` with `page.addInitScript`, and export a character that fits only without its play style. The PDF downloads and the message appears. (The other PDF exports in that file show no message.)
- [X] T014 [US1] Export both editions for a character with 5 features and one with 30, using the running app or a script. Turn the pages into images and look at them. Confirm that nothing overlaps, is cut off or runs outside a box in app/assets/character-sheet-2024.pdf or app/assets/character-sheet-original.pdf. Depends on T010 to T013.

**Checkpoint**: `pnpm test` passes, including the unchanged T002 snapshot. This is the MVP.

---

## Phase 4: User Story 2 - Play style in the character file (Priority: P2)

**Goal**: prove that the export button and both import buttons keep the play style exactly.

**Independent Test**: export a character, import the file from each import button, and compare the text on the sheet.

This works today, so these tests should pass as soon as they are written. If one fails, fix the cause in app/hooks/useCharacterSheet.ts or app/hooks/useCharacterGenerator.ts.

- [X] T015 [US2] Add a round-trip test to tests/e2e/edit-export.spec.ts:
  - open a character, and in edit mode set the play style to two lines with an accent and an emoji. Save;
  - export JSON. The file's `playStyle` equals the text exactly;
  - go back to the generator page and import the file. The Actions tab shows the same text;
  - open a different character with its own play style, and import the file from the sheet. The text is replaced by the file's.
- [X] T016 [US2] Add a test to tests/e2e/edit-export.spec.ts: import an old single-class character (`withoutClasses()` plus `class` and `level`) with a play style. The sheet shows it, and the exported PDF has it, read with pdf-lib from the first features box. Then change the play style in edit mode, save and export again: the PDF has the new text. Depends on T012 and T013.

**Checkpoint**: Stories 1 and 2 work.

---

## Phase 5: User Story 3 - Files with a missing or damaged play style (Priority: P3)

**Goal**: such a file opens as a character without a play style, instead of crashing the sheet.

**Independent Test**: import files whose play style is missing, empty, a number, a list and an object. Each character opens and has no play style.

### Tests for User Story 3

> Write these first, and confirm that the damaged cases fail.

- [X] T017 [P] [US3] Extend tests/characterStore.test.ts with every row of the import table in specs/007-play-style-export/contracts/character-file.md:
  - valid text is unchanged, including spaces at either end, and the order of the object's keys is unchanged;
  - missing, `''`, `'  \n'`, `null`, `42`, `['x']` and `{ role: 'x' }` give a character without the property `playStyle`, and every other field is kept;
  - the same holds for the old single-class format, and for `readLastCharacter` with a stored `42`;
  - the input object is not changed.
- [X] T018 [US3] Add tests to tests/e2e/edit-export.spec.ts:
  - with a character that has a play style open, import a file whose `playStyle` is `42`. The new character opens with no Play Style section, and still does after a reload;
  - do the same with a file that has no play style. Then write one in edit mode and save, and it shows.

### Implementation for User Story 3

- [X] T019 [US3] In `parseCharacter` in app/utils/characterStore.ts, delete `playStyle` from the filled copy unless it is a string with something other than white space (research R7). Don't trim valid text or move its key.

**Checkpoint**: all three stories work.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T020 [P] Update README.md: under "Usage" or "Your last character", say that PDF and JSON exports include the play style and that importing a JSON file restores it. Remove "PDF export with filled character sheet" from "Future Enhancements", because the app already has it.
- [X] T021 [P] Add a note to the PDF assumption in specs/005-play-style-suggestion/spec.md: feature 007 replaces it.
- [X] T022 Run `pnpm check` as defined in package.json and fix anything this feature broke. Confirm with `git diff` that the T002 snapshot hasn't changed since it was first committed.
- [X] T023 Run steps 2 and 3 of specs/007-play-style-export/quickstart.md in the running app. Report anything not checked, such as the PDF on a real phone. *Done on 2026-12-27: PDFs checked as page images made by a script, the JSON steps by the browser tests. Not checked: a phone's PDF viewer.*

---

## Dependencies & Execution Order

```text
Phase 1 → Phase 2 → US1 (Phase 3) → US2 (Phase 4) ─┐
    │                                              ├─► Phase 6
    └─────────────► US3 (Phase 5) ─────────────────┘
```

- **Phase 2** blocks only US1. T002 must be committed before T004.
- **US1** needs nothing from the other stories.
- **US2**: T015 needs only Phase 1. T016 needs US1, for the PDF.
- **US3** needs only Phase 1, so it can be done alongside US1.

**Shared files**: these tasks edit the same file, so don't run them at the same time.

| File | Tasks |
|---|---|
| app/utils/characterPdf.server.ts | T004, T005, T011, T012 |
| tests/pdfTemplates.test.ts | T002, T007 |
| tests/pdfPlayStyle.test.ts | T003, T007 |
| tests/e2e/edit-export.spec.ts | T013, T015, T016, T018 |

## Parallel Examples

- **US1**: write T006, T007 and T008 together. After T009, do T010, T011 and T013 together, then T012.
- **US3**: T017 can run alongside any US1 task.
- **Across stories**: US3 alongside US1.
- **Polish**: T020 and T021 together.

## Implementation Strategy

1. **MVP**: Phases 1–3. Both PDFs print the play style. Stop and look at them (T014).
2. **Round trip**: Phase 4.
3. **Damaged files**: Phase 5. It fixes a crash that exists today and is one small change, so it can also go first.
4. **Finish**: Phase 6.

No task needs an OpenRouter key.
