# Contract: Play Style in the PDF

## Field mapping (browser)

`mapCharacterToPDF` and `mapCharacterToPDF2024` both set `Play Style` to the trimmed, capped text. They leave the key out when there is none. Every other entry stays as it is today.

## `GET /api/pdf`

Parameters, status codes and headers are unchanged. New behavior for the `Play Style` entry:

| Entry | PDF |
|---|---|
| Missing, blank or not text | Same as today |
| Fits with the features | First features box starts with `Play Style: <text>`, then a blank line and the features. Same page count as today. |
| Doesn't fit | Every form field has the same value and size as without a play style. One or more pages follow, starting with the character's name and "Play Style". |
| Over 2,001 characters (hand-made link) | The rest is ignored |

Unsupported characters are replaced the same way as in the rest of the sheet, on the extra page too.

## Export button

| Case | Result |
|---|---|
| Link short enough | The PDF downloads, as today |
| Too long only because of the play style | The PDF downloads without it, and a message says: "The play style was left out of this PDF because this browser can't send that much text. A newer browser can include it." |
| Too long without it as well | Today's error message |
