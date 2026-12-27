# Data Model: Play Style Suggestion

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Only what changes from [004's data model](../004-faster-character-generation/data-model.md) is listed.

## CharacterData (saved and exported)

| Field | Type | Notes |
|---|---|---|
| playStyle | string, optional | Advice on playing the current build. Absent on older characters and when the AI returned none. |

**No migration:** an absent field is valid. Older versions of the app ignore the field when they import a newer file.

**Empty means absent:** a missing, empty or whitespace-only value counts as no play style.

## AI replies

| Reply | Field | Type | Rule |
|---|---|---|---|
| CharacterDraft | playStyle | string | Trimmed and copied. Left off the character if unusable. |
| LevelUpChangeSet | playStyle (top level) | string | Trimmed, then replaces the existing text. Existing text is kept if unusable. |
| LevelUpChangeSet | set.playStyle | string | Used only when the top-level value is unusable. |
| Clarification | none | | Unchanged. |

**Unusable** means missing, not a string, or empty after trimming.

## When the value changes

| Event | Result |
|---|---|
| New character, usable value | Set to the AI's text |
| New character, unusable value | Absent |
| Level-up, usable value | Replaced, including text the player edited |
| Level-up, unusable value | Kept as it was, or still absent |
| Level-up asks for a choice | Unchanged until the level-up is applied |
| Player edits it | Set to the player's text; clearing it stores an empty string |
| Features, spells or attacks edited by hand | Unchanged |
| Export, then import | Unchanged |
