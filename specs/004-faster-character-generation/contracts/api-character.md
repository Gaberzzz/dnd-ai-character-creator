# Contract: `POST /api/character`

> **Level-ups changed in [feature 008](../../008-guided-level-up/contracts/api-character.md).** It replaces the level-up request and questions described here.

The browser-facing contract is **unchanged in shape**, so `useCharacterGenerator` keeps working. The two differences are that the `prompt` is now the player's raw text, and the reply is always a complete character.

## Request (multipart form)

| Field | Required | Meaning |
|---|---|---|
| `prompt` | yes | The player's own text, e.g. `"level 5 half-elf ranger who hunts undead"` or `"Level up 1 level of Rogue"`. **No longer wrapped** in the schema prompt by the browser. |
| `apiKey` | no | The player's OpenRouter key. If absent, the server uses `OPENROUTER_API_KEY`. If neither exists: 400, as today. |
| `existingCharacter` | level-up only | A complete `CharacterData` as JSON. |
| `messages` | level-up after a clarification | `[{ role, content }]` history, as today. |

## Responses

**200, character**: the content is a complete `CharacterData`, with derived values filled and spell details enriched.

```json
{ "choices": [{ "message": { "content": "<JSON string of CharacterData>" } }], "modelCalls": 1 }
```

**200, clarification** (level-up): the content is `{"type":"clarification","question":"…","options":["…"],"context":"…"}`. This is unchanged.

**400**: missing key, as today. **401**: key rejected, as today.

**500**: `{ "error": "Failed to generate character", "details": "…" }`. Returned when the model call fails or its answer can't be parsed as a draft, change set or clarification.

`toolCallCount` is replaced by `modelCalls`, which is always 1. The browser never read it.

## Outbound call to OpenRouter (one per request)

The request body sends:
- `models`: the same free list as today.
- `messages`: `[system, user]`, or `[system, …history]` for a level-up after a clarification.
- `max_tokens: 8192`.
- `reasoning: { effort: 'low' }`.
- `response_format: { type: 'json_object' }`.

It **no longer sends `tools`**. The headers are as today.

## Outbound calls to dnd5e-api

`GET https://www.dnd5eapi.co/api/2014/spells/{index}` once per spell not already in the cache, all in parallel, with a 4 s timeout each. `GET /api/2014/spells` is called at most once per server instance, and only after a 404. No other dnd5e-api endpoints are called.
