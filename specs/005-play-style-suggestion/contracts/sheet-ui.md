# Contract: Play Style section

**Location**: the first item in the Actions tab, above "Weapons & Attacks".

**Heading**: "Play Style", in the same style as the tab's other headings.

| Play style | Edit mode | What shows |
|---|---|---|
| Has text | Off | Heading and full text. Line breaks the player typed are kept. |
| Has text | On | Heading and a multi-line text box holding the text |
| Missing, empty or only spaces | Off | Nothing: no heading and no gap |
| Missing, empty or only spaces | On | Heading and an empty multi-line text box |

- The text is shown as plain text, so any HTML in it is not run.
- The text box has an accessible name of "Play Style".
- Edits go through the sheet's existing change handler, so Save, Cancel and JSON export treat it like every other field.
- The PDF export does not include it.
