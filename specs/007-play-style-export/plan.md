# Implementation Plan: Play Style in PDF and JSON Files

**Branch**: `claude/kind-allen-v62dso` (spec dir `007-play-style-export`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-play-style-export/spec.md`

## Summary

Both PDF editions gain the character's play style. JSON export and import already carry it, so they get tests, plus a fix for damaged files that crash the sheet today.

**Technical approach**:
- **Browser:** both field mappings add the play style to the PDF link under a reserved `Play Style` key.
- **Server:** `fillCharacterPdf` puts it ahead of the features on page 1 when everything fits in full. Otherwise it leaves the features alone and adds a page.
- **Speed:** a new `wrapText` replaces pdf-lib's slow line wrapping when measuring text. Without it, a long play style took up to 31 seconds; with it, about half a second.
- **Import:** `parseCharacter` drops a play style that is blank or not text.
- **JSON export:** no code change.

The PDF approach was prototyped and measured first. Decisions and numbers are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7, pdf-lib 1.17. No new dependencies.

**Storage**: none on the server. Characters live in browser storage and exported JSON, whose format is unchanged.

**Testing**: Vitest 4 for units and the PDF route, Playwright for the export and import buttons. Full gate: `pnpm check`.

**Target Platform**: Vercel serverless functions, or `react-router-serve` on Node; desktop and mobile browsers.

**Project Type**: web application (one React Router app).

**Performance Goals**: a PDF with a 2,000-character play style in under 3 seconds (SC-006).

**Constraints**:
- No text printed today may be lost, and text boxes stay at 6 points or larger.
- PDFs without a play style stay the same.
- The PDF link stays within 13,000 characters.

**Scale/Scope**: 5 app files changed, none added; 5 test files extended, 1 test file and 1 fixture added; README updated.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the repo's working norms: `pnpm check` must pass, and tests stay offline.

**Post-design re-check**: the design adds no dependency, service or AI call. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/007-play-style-export/
├── plan.md                  # This file
├── research.md              # Phase 0: decisions R1–R8, with measurements
├── data-model.md            # Phase 1: play style rules and placement
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   ├── pdf-export.md        # Mapping, /api/pdf and the export button
│   └── character-file.md    # JSON export and import
├── checklists/requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── utils/
│   ├── pdfLink.ts                # reserved key, length limit, retry without the play style
│   ├── pdfFieldMapping.ts        # add the play style in both mappings
│   ├── characterPdf.server.ts    # wrapText, placement, extra page
│   └── characterStore.ts         # drop a blank or non-text play style
└── hooks/useCharacterSheet.ts    # tell the player when the play style was left out

tests/
├── pdfFieldMapping.test.ts       # EXTEND
├── pdfTemplates.test.ts          # EXTEND: today's PDFs without a play style
├── pdfPlayStyle.test.ts          # NEW: wrapText, placement, extra page (runs beside pdfTemplates)
├── fixtures/pdfForms.ts          # NEW: characters and helpers both PDF tests use
├── __snapshots__/pdfTemplates.test.ts.snap  # NEW: today's PDFs without a play style
├── api.pdf.test.ts               # EXTEND
├── characterStore.test.ts        # EXTEND
└── e2e/edit-export.spec.ts       # EXTEND

README.md                         # say that exports include the play style
specs/005-play-style-suggestion/spec.md  # note that 007 replaces its PDF assumption
```

**Structure Decision**: this is the existing single React Router app. Each change goes in the file that already owns that step.

### Changes in `characterPdf.server.ts`

1. **`wrapText(text, font, size, width)`** returns the same lines as pdf-lib, and says whether a word was too wide for them. `fits` uses its line count in place of pdf-lib's layout.
2. **`layoutInBoxes`** holds the size search now inside `fillTextBox`, and returns null when the text doesn't fit in full. `fillTextBox` uses it, then shortens text on null as it does today. The search order must not change, or existing PDFs would.
3. **Placement** happens before the field loop: either the features boxes get the combined text, or an extra page is drawn. The page's lines are worked out in a separate function, so that tests can read them.

`tests/pdfTemplates.test.ts` expects every mapped key to be a template field. It must allow `Play Style`, and also check that neither template has a field with that name.

### Order of work (suggested; tasks.md will refine it)

1. **Safety net:** record today's field text and font sizes for characters without a play style, so any change shows.
2. **Story 1:** `wrapText` and `layoutInBoxes`, then the mappings, placement, extra page and link retry, with tests.
3. **Story 3:** the `parseCharacter` fix, with tests.
4. **Story 2:** browser tests for the round trip.
5. README, `pnpm check`, then steps 2 and 3 of [quickstart.md](./quickstart.md).

Stories 1 and 3 are independent of each other.

## Risks

| Risk | Mitigation |
|---|---|
| `wrapText` wraps differently from pdf-lib, so text is cut off or PDFs change | It matched on 3,000 random texts in the prototype. A test compares the two, and step 1 catches changes to existing PDFs. |
| Page 1 text gets small when it is shared (6.5 points with 8 long features on the 2024 sheet) | Never below today's 6-point minimum. If it reads badly in quickstart step 2, raise the minimum for sharing, so that more characters use the extra page. |
| An old browser can't send everything | The PDF is made without the play style, and the player is told. |

## Complexity Tracking

No constitution violations to justify.
