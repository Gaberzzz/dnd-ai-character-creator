# Data Model: Play Style in PDF and JSON Files

No new character fields. `CharacterData.playStyle` (optional text) exists since feature 005.

## Rules for `playStyle`

| Where | Value | Result |
|---|---|---|
| Import and reload | Text with visible characters | Kept exactly, same position in the object |
| Import and reload | Missing | Stays missing |
| Import and reload | Blank, or not text | Removed; the rest of the character is kept |
| JSON export | Any | Written as it is on the character |
| PDF | Missing or blank | Nothing sent, and the PDF is unchanged |
| PDF | Text | Trimmed at both ends, capped at 2,000 characters |

## PDF link

The link's field values (`PdfFields`) gain one optional entry:

| Key | Type | Notes |
|---|---|---|
| `Play Style` | text, up to 2,001 characters including "…" | Reserved: not a field of either template. The server places it. |

## Placement on the server

```text
no text ─────────────────────────────────────► unchanged PDF
text ─► every word fits the first box's width at 9 pt?
          │ no ──────────────────────────────► extra page
          └ yes ─► play style + features fit in full at 6 pt or more?
                   (original sheet: play style whole in the first box)
                     │ yes ──────────────────► features boxes, play style first
                     └ no ───────────────────► extra page, features untouched
```
