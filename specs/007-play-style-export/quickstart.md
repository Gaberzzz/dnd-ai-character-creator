# Quickstart: Validate Play Style in PDF and JSON Files

Expected behavior is in [contracts/pdf-export.md](./contracts/pdf-export.md) and [contracts/character-file.md](./contracts/character-file.md). No OpenRouter key is needed.

## 1. Automated checks

```bash
pnpm install
pnpm check
```

**Expected**: passes. New tests cover:

| Test file | Checks |
|---|---|
| `tests/pdfFieldMapping.test.ts` | `Play Style` is sent, trimmed, capped, or left out |
| `tests/pdfTemplates.test.ts` | PDFs without a play style are unchanged |
| `tests/pdfPlayStyle.test.ts` | Placement in both editions, nothing lost, long words, many lines, time limit, `wrapText` against pdf-lib |
| `tests/api.pdf.test.ts` | Full path through the link, and the retry when the link is too long |
| `tests/characterStore.test.ts` | Every row of the import table |
| `tests/e2e/edit-export.spec.ts` | Export button to both import buttons; a damaged file opens |

## 2. Look at the PDFs

Run `pnpm dev`, import a character file and export both editions of each:

| Character | Expect |
|---|---|
| Level 1–3, 120-word play style | Play style on page 1, at the start of the features |
| Level 15 or higher with many long features | Features as before; play style on a last page with the character's name |
| No play style | No "Play Style" anywhere and no extra page |

Open one PDF in a phone's viewer as well as on a computer.

## 3. JSON round trip

1. Edit the play style to two lines with an accent and an emoji, then save.
2. Export JSON, go back to the generator page and import the file. **Expected**: identical text.
3. Import it again from the open sheet's menu. **Expected**: identical text.
4. Change `playStyle` in the file to `42` and import it. **Expected**: the character opens, with no Play Style section.
