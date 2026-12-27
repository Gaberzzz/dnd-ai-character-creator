# Contract: Play Style in the Character File

## Export

The file is the whole character as JSON. When the character has a play style, the file has a top-level `"playStyle"` with the exact text.

```json
{ "characterName": "Mira", "playStyle": "Open each fight from hiding…" }
```

(Other fields left out here.)

## Import

This applies to both Import JSON buttons, and to the character reopened after a reload.

| `playStyle` in the file | Character after import |
|---|---|
| `"Shoot from hiding.\nThen move."` | Same text, line break included |
| Missing | No play style, even if the previous character had one |
| `""`, `"  \n"` | No play style |
| `null`, `42`, `["x"]`, `{ "role": "x" }` | No play style, and everything else is kept |

None of these makes the import fail. Current and old single-class files follow the same rules.
