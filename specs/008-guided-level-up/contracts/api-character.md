# Contract: POST /api/character for level-ups

New-character requests, model choice, API keys and error responses don't change. See [feature 004](../../004-faster-character-generation/contracts/api-character.md).

## Request (form fields)

| Field | Required | Notes |
|---|---|---|
| `existingCharacter` | yes | The character as JSON, before the level-up |
| `choices` | yes | [LevelUpChoices](../data-model.md#levelupchoices) as JSON |
| `answers` | no | JSON list of [answers](../data-model.md#answer), oldest first |
| `model`, `apiKey` | as today | |

`prompt` and `messages` are no longer read for level-ups.

## Responses

| Case | Status | Body |
|---|---|---|
| Finished | 200 | The complete new character, in today's `choices[0].message.content` wrapper. Nothing is saved by the server. |
| Question | 200 | In the same wrapper: `{ "type": "clarification", "kind", "question", "options", "context" }` |
| `choices` missing | 400 | `This page is out of date. Reload it and try again.` |
| Choices not valid | 400 | `Invalid level-up`, with the first problem in `details` |
| AI or key errors | as today | |

A 400 is sent before any AI call. Every other request makes exactly one.

**Question rules**:
- An unknown or missing `kind` becomes `spells` if the question mentions spells or cantrips, otherwise `other`.
- A `subclass` or `feat` question about something already settled becomes `other`.
- `options` is always a list of text, and may be empty.
- If the AI finishes with a subclass or feat still open, the server returns that question with `options: []`, and discards the reply.

## AI reply

As in [feature 004](../../004-faster-character-generation/contracts/ai-replies.md), except:

- `classes`, `hitPointMaximum`, `hitDice` and the ability scores in `set` are ignored.
- `rulesEdition` can't be set.
- A clarification has a `kind`.

## What the AI is told

The message holds the character with the choices already applied, and then:

- the edition, and the class level gained;
- what the app has applied, and that it must not be changed or added again;
- the chosen feats to describe, each with `"category": "feat"`;
- the questions still open, in the order subclass, feat, spells;
- the answers so far, and the player's notes.

The instructions also cover:
- features and spells for the chosen edition only;
- spell levels by class level, not total level;
- for a new class, only its multiclass proficiencies and no saving throws;
- attacks and armor class when a score or the proficiency bonus changed them;
- never asking again about something already settled.
