# Contract: Level-up form, questions and review

This replaces the flow in [feature 005](../../005-play-style-suggestion/contracts/level-up-ui.md). The Level Up button itself doesn't change. All of it works at 320px wide, by keyboard, and with 44px touch targets.

## Page

The generator page in level-up mode shows the character's name with Cancel, the model and API key controls, and **one** of the form, the question or the review. The text request and the import button are not shown.

## Form

| Section | Control | Shown |
|---|---|---|
| Rules | 2024 or 2014 | Always. Starts on the character's edition. |
| Class | One option per class ("Fighter 4 → 5"), and "Add a new class" | Always. A single class starts selected; with several, none is. |
| New class | The 13 known classes the character doesn't have, or "Other" with a name | After "Add a new class" |
| Hit die | d4 to d12 | For each unrecognized class |
| Requirement warning | Names each class and score, with "My DM allows this" | When requirements aren't met |
| Hit points | "Average (6)" or "Rolled" with a number | Always. Starts on average. |
| Other hit point bonuses | Number, filled in by the app | Always |
| Hit point result | "44 → 52" | When it can be worked out |
| ASI or feat | "Ability scores" or "Feat"; at 2024 level 19 also "Epic Boon" | Only when the level grants one |
| Ability scores | +2 to one, or +1 to two, with old and new scores. Scores at their limit are disabled. | With an ASI |
| Feat | Name, or "Suggest some for me"; "Raises an ability score" with the ability and amount | With a feat |
| Level 20 increases | Text only | Barbarian 20, and Monk 20 under 2024 |
| DM house rules | Switch, off | Always |
| Both ASI and feat | Third option beside ASI and feat | Switch on, and the level grants a choice |
| DM bonus | None, ability scores or feat | Switch on |
| Missing values | Number | When a score or the maximum hit points can't be read |
| Notes | Text | Always |
| Continue | Button | Always |

- Continue with problems shows each one beside its field, moves focus to the first, and sends nothing.
- Changing the class or edition drops only the choices that no longer apply.
- Turning the switch off drops "Both" and the DM bonus. "Both" becomes no choice, so the player picks again.

## Question

| Kind | Options | Text box |
|---|---|---|
| Subclass, other | Press one to answer | Always, with Submit |
| Feat | Select one | Always. "Raises an ability score" shows too, and Submit sends both. |
| Spells | Select any number | Always, commas between names. Submit sends selected and typed together. |

Submit is disabled until there is an answer. Back returns to the form.

## Review

- Changes are grouped as in the [data model](../data-model.md#characterchange-review), with empty groups left out.
- Replaced values show as "old → new". Added and removed entries are labelled in words, not only by color.
- New features show their descriptions.
- Buttons: "Apply level-up", "Back to choices" and "Cancel".
- Focus moves to the review's heading when it opens.

## Events

| Event | Result |
|---|---|
| Apply | The character is saved, the sheet opens, and the level-up ends |
| AI step fails | The error shows. The form and any answers are kept, and the player can retry. |
| Cancel, in any step | Any request is stopped, and the sheet reopens with the character unchanged |
| A late reply after Cancel or Back | Ignored |
