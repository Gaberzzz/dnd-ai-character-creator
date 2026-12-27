# Feature Specification: Play Style in PDF and JSON Files

**Feature Branch**: `claude/kind-allen-v62dso`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "llm output now has play style, right? it should be also included somewhere on the pdf outputs and on the export json, and can be accepted by import json. MAKE NO MISTAKES"

## Current Experience

Checked on 2026-12-27 by running the app's own export and import steps on a sample character:

- **AI output:** yes, the AI writes a play style for new characters and level-ups, and the sheet shows it (feature 005).
- **PDF:** neither the 2024 nor the original sheet prints it. Feature 005 left this out because the official sheets have no box for it.
- **JSON export and import:** a play style already survives both, for current and old-format characters. No test covers this through the app's own export and import buttons.
- **Damaged files:** a file whose play style is a number, list or object is reported as imported successfully, and then the character sheet crashes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play style on the printed sheet (Priority: P1)

A player exports their character as a PDF to print or read at the table. The PDF includes the same play style they see in the app, under a "Play Style" label, whichever sheet edition they chose.

**Why this priority**: This is the only part of the request that is missing today.

**Independent Test**: Export one character with a play style in both editions. Confirm each PDF shows the "Play Style" label and the full text, and that everything printed before is still there.

**Acceptance Scenarios**:

1. **Given** a character with a play style of 120 words or fewer, **When** the player exports the 2024 sheet, **Then** the PDF shows the whole play style under a "Play Style" label.
2. **Given** the same character, **When** the player exports the original sheet, **Then** the PDF shows the whole play style under a "Play Style" label.
3. **Given** a character whose features leave room, **When** the player exports either edition, **Then** the play style is on the first page, ahead of the features in the features area.
4. **Given** a character whose features leave too little room, **When** the player exports either edition, **Then** the play style is on an extra page at the end, and the features print as they do today.
5. **Given** a character without a play style, **When** the player exports either edition, **Then** the PDF is the same as today, with no "Play Style" label and no extra page.
6. **Given** a player who edited the play style and saved, **When** they export a PDF, **Then** it shows the edited text.

---

### User Story 2 - Play style in the character file (Priority: P2)

A player exports their character as JSON to back it up or share it. Importing the file, from the generator page or from an open sheet, brings back the same play style.

**Why this priority**: This works today, but nothing guards the full path from the export button to the import button. The request names it, so it must be proven and kept working.

**Independent Test**: Export a character with a play style, import the file from each of the two import buttons, and confirm the text on the sheet is identical.

**Acceptance Scenarios**:

1. **Given** a character with a play style, **When** the player exports it as JSON, **Then** the file contains the full play style, unchanged.
2. **Given** that file, **When** the player imports it from the generator page, **Then** the sheet shows the same play style.
3. **Given** that file, **When** the player imports it from an open character sheet, **Then** the sheet shows the file's play style in place of the previous character's.
4. **Given** a file in the old single-class format that has a play style, **When** the player imports it, **Then** the play style is kept.
5. **Given** a character that was imported with a play style, **When** the player exports a PDF, **Then** the PDF includes it.

---

### User Story 3 - Files with a missing or damaged play style (Priority: P3)

A player imports a file saved before play styles existed, or one that was edited by hand. The character still opens.

**Why this priority**: Such files are uncommon, but today a damaged one crashes the sheet after a success message.

**Independent Test**: Import files whose play style is missing, empty, a number, a list and an object. Confirm that each character opens and has no play style.

**Acceptance Scenarios**:

1. **Given** a file without a play style, **When** the player imports it, **Then** the character opens with no Play Style section, and one can be written in edit mode.
2. **Given** a file whose play style is not text, **When** the player imports it, **Then** the character opens as if it had no play style, and the rest of the file is kept.
3. **Given** an open character with a play style, **When** the player imports a file without one, **Then** the previous character's play style does not appear on the new sheet.

---

### Edge Cases

- **Play style of only spaces or line breaks:** it counts as having none, on the sheet and in the PDF.
- **Play style longer than 120 words, written by the player:** the JSON file keeps all of it. The PDF prints up to 2,000 characters of it, cut between words and ending in "…" if anything is left out.
- **Line breaks:** they are kept in the JSON file and in the PDF.
- **Characters the PDF font lacks:** they are replaced as in the rest of the PDF. The JSON file keeps the originals.
- **A word too long for the features area, such as a web address:** the play style goes on the extra page, where the word is broken over lines.
- **Many short lines:** the extra page continues on further pages if one isn't enough.
- **Features already too long for the sheet:** they are shortened exactly as today. The play style goes on the extra page and removes nothing more.
- **Character already open in the browser with a damaged play style:** after a reload it opens as if it had none.

## Requirements *(mandatory)*

### Functional Requirements

**PDF export**

- **FR-001**: Both PDF editions MUST print the character's play style when there is one, under the label "Play Style".
- **FR-002**: The PDF MUST print the play style in full up to 2,000 characters. If a longer one is cut, it MUST end in "…".
- **FR-003**: The play style MUST be printed on the first page, ahead of the features in the features area, when the play style and all the text already printed there fit in full, and no word of the play style is too long for a line there.
- **FR-004**: Otherwise, the play style MUST be printed on an extra page at the end that also shows the character's name.
- **FR-005**: Adding the play style MUST NOT remove or shorten any other text that the PDF prints today. Text sharing its area may get smaller, but not below the smallest size used in the sheet's text boxes today.
- **FR-006**: The PDF of a character without a play style MUST NOT change.
- **FR-007**: Every character that can be exported to PDF today MUST still be exportable once it has a play style. If an older browser can't send the whole sheet with the play style, the PDF MUST be made without the play style and the player MUST be told.

**JSON export and import**

- **FR-008**: The exported JSON file MUST contain the play style exactly as it is on the character.
- **FR-009**: Both places that import a character file MUST restore the file's play style exactly, in current and old-format files.
- **FR-010**: Import MUST accept files with no play style, and MUST NOT carry one over from the previously open character.
- **FR-011**: If the play style in a file is not text, or is blank, import MUST treat the character as having none and keep the rest of the character. The same MUST apply when the app reopens the last character after a reload.
- **FR-012**: Files exported before this feature MUST still import, and the name and position of the play style within the file MUST NOT change.

### Key Entities

- **Play style**: a short piece of text on how to play one character's current build. Each character has at most one, and it may be absent.
- **Character file**: the JSON file a player exports and imports. It holds the whole character, including the play style.
- **PDF sheet**: a filled-in copy of the 2024 or original character sheet. It gains the play style.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of play styles of 120 words or fewer print in full, in both editions, for a test set covering a low-level martial, a high-level caster and a character whose features overflow the sheet.
- **SC-002**: For that test set, 100% of the text printed before this feature is still printed.
- **SC-003**: 100% of play styles are identical after an export and import, from both import buttons.
- **SC-004**: 0 crashes when importing files whose play style is missing, blank, a number, a list or an object.
- **SC-005**: Exporting and importing take the same number of clicks as today.
- **SC-006**: Making a PDF with a play style of 2,000 characters takes under 3 seconds.

## Assumptions

- "PDF outputs" means both editions the app offers, 2024 and original.
- The request leaves the location open. The features area was chosen because the advice is about using those abilities, and it is the largest text area on the first page. The extra page is a fallback, so that advice never pushes out rules text.
- "Import JSON" means character files exported by this app. Importing files from other tools, or a raw AI reply, is out of scope.
- This feature replaces one assumption in feature 005, which left the PDF out of scope. Everything else in 005 is unchanged, including how the AI writes the play style and how the sheet shows it.
- Generating a play style for a character that lacks one, at export or import, is out of scope.
