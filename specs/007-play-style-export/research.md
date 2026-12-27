# Research: Play Style in PDF and JSON Files

The PDF decisions were tried in a throwaway prototype on 2026-12-27 and measured. The prototype is not in the repo.

## R1. How the play style reaches the server

**Decision**: Send it in the PDF link with the field values, under one reserved key, `Play Style`. Neither template has a field with that name.

**Rationale**: Whether the play style fits beside the features depends on font measurements, and only the server has the font and templates. A separate key lets the server choose the place. Links without the key work as before.

**Alternatives considered**:
- *Join it to the features text in the browser*: the server could no longer tell the two apart, so long features would be cut to make room (breaks FR-005).
- *A separate URL parameter*: it needs its own encoding, for no gain.

## R2. Where it goes

**Decision**: Put `Play Style: <text>`, a blank line and then the features in the features boxes, if everything fits in full at 6 points or more. Otherwise leave the features alone and add a page.

| Edition | First box | Continues in |
|---|---|---|
| 2024 | `CLASS FEATURES 1` (page 1) | `CLASS FEATURES 2` (page 1) |
| Original | `Features and Traits` (page 1) | `Feat+Traits` (page 2) |

On the original sheet the second box is on page 2, so a size counts only if the whole play style fits in the first box (FR-003). On the 2024 sheet it may run across both columns.

**Measured** with a 120-word play style and features of about 240 characters each. In every one of the 54 combinations tried, nothing that printed before was lost.

| Edition | Features that still leave room on page 1 | Moves to the extra page |
|---|---|---|
| 2024 | up to 8 (about 1,900 characters) | 12 or more (about 2,900) |
| Original | up to 16 (about 3,900) | 20 or more (about 4,800) |

**Alternatives considered**:
- *After the features*: it would be the first thing lost or pushed to page 2, and it is harder to find.
- *Personality box (2024)*: too small for 120 words beside what is there.
- *Portrait box (2024) or Backstory box (original)*: both are empty today, but players fill them in by hand, and their titles would mislabel the text.
- *Always an extra page*: simple, but most characters have room on page 1.

## R3. The extra page

**Decision**: Same page size as the sheet, 54-point margins. The character's name and "Play Style" at 16 points, then the text at 11 points. If the text is longer than the page, continue on another.

**Rationale**: 2,000 characters take about 21 lines, so one page is nearly always enough. Only many short lines need more: 200 one-word lines took 5 pages.

**Long words**: pdf-lib does not break a word wider than the line. It puts that word and the rest of the paragraph on one line that runs off the edge. So a play style with a word too wide for the features box at 9 points goes to the extra page, where a space is added after every 40 characters of an unbroken run. 40 of the widest character still fit the line. The name is larger, so its runs are broken after every 30.

## R4. Speed: wrap text without pdf-lib

**Decision**: Add `wrapText`, which builds each line from the start and stops at the first word that doesn't fit. A word wider than the line goes on one line with the rest of its paragraph, as in pdf-lib, and `wrapText` reports it as too wide. `fits` uses the line count and no longer calls pdf-lib's layout.

**Rationale**: pdf-lib starts each line with the whole remaining paragraph and drops one word at a time. That is very slow for one long paragraph, which is what the AI is told to write. `fits` runs many times per export.

| 2024 sheet | pdf-lib layout | `wrapText` |
|---|---|---|
| No play style, 26 features | 0.7 s | 0.2 s |
| 120 words, 8 features | 3.7 s | 0.3 s |
| 285 words, 26 features | **31.5 s** | 0.5 s |

`wrapText` gave exactly pdf-lib's lines on 3,000 random texts, 103 of them with a word wider than the line.

An earlier version went back to pdf-lib's layout when a word was too wide. One long web address in a feature then made an export with a 2,000-character play style take 9.0 s. Now it takes 0.5 s.

**Alternatives considered**: a lower character limit (120 words still took 3.7 s); trying fewer font sizes (changes today's PDFs).

## R5. Length limit

**Decision**: The browser caps the play style at 2,000 characters with the existing `cap`, which cuts between words and adds "…". The server ignores anything past 2,001 characters.

**Rationale**: AI play styles are about 700 characters, so the cap only affects long text written by the player. The server limit stops a hand-made link from producing thousands of pages.

## R6. Links that are too long

**Decision**: If the link with the play style is too long, build it again without the play style, and tell the player. If it is still too long, fail as today.

**Rationale**: Vercel refuses URLs over 14 KB ([Vercel docs](https://vercel.com/docs/errors/URL_TOO_LONG)), and the app stops at 13,000 characters. Browsers that can compress are nowhere near that: with every long field full plus a 2,000-character play style, links were under 5,000. Safari before 16.4 can't compress, and there a full character is already close to or over the limit.

**Alternatives considered**: shortening the play style step by step (more code, for old browsers only); raising the limit (the margin protects against Vercel's refusal).

## R7. Import

**Decision**: `parseCharacter` removes `playStyle` unless it is text with something other than white space. Valid text is left exactly as it is, in the same position.

**Rationale**: Both import buttons and the reload path go through `parseCharacter`, so one change covers FR-009 to FR-011. Today it passes any value along, and `PlayStyleSection` then crashes on `.trim()`. That was confirmed with a number, a list and an object.

**Alternatives considered**: guarding in `PlayStyleSection` only (the bad value would stay in storage and exports, and reach the PDF code); turning numbers into text (the AI path already treats them as absent).

## R8. JSON export

**Decision**: No code change. Add a browser test from the export button to both import buttons.

**Rationale**: Export writes the whole character object, so it already includes `playStyle`.
