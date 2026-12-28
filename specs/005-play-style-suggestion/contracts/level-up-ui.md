# Contract: Level Up button and flow

> **Level-ups changed in [feature 008](../../008-guided-level-up/contracts/level-up-ui.md).** It replaces the flow after the button is pressed. The button itself is the same.

## Button

**Location**: the sheet header's action buttons, directly after Edit.

| State | Result |
|---|---|
| View mode, total level below 20 | "Level Up" button, enabled |
| View mode, total level 20 or more | Button disabled, with the visible text "Maximum level reached" |
| Edit mode | Not shown |

`onLevelUp` changes from `() => void` to `(character: CharacterData) => void` on the sheet. The sheet calls it with its current character. The header keeps a callback with no arguments.

## Flow

| Event | Result |
|---|---|
| Press Level Up | Opens the generator page in level-up mode. The request reads "Level up 1 level of {first class}". The model is "Free models (default)". The character shown is stored as the current one. |
| Change the model | Used for this level-up and its follow-up questions |
| Submit, AI asks for a choice | The question shows; answering continues with the same model |
| Submit, succeeds | The levelled-up sheet opens, and the request text and level-up state are cleared |
| Submit, fails | The error shows, the page stays in level-up mode, and the character is unchanged |
| Cancel | The sheet reopens with the character as it was when Level Up was pressed, and the request text and level-up state are cleared |
| Cancel while a request is running | Same as Cancel. The request is stopped, no error shows, and a late reply is ignored. |
| Try again after a failure | Sends the request as a new conversation, without earlier questions or answers |
| Import a file | The level-up ends and the imported character opens |
| Import a valid file while a request is running | The request is stopped, no error shows, and a late reply is ignored. The imported character opens. This applies to new characters too. |

Stopping a request ends it in the browser. The AI provider may still finish it and charge for it if the paid model was chosen.
