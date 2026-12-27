# Contract: `POST /api/character` (changes only)

Everything not listed here is unchanged: the prompt, `existingCharacter`, `messages`, how the key is chosen, and the success response.

## Request (multipart form)

| Field | Required | New? | Meaning |
|---|---|---|---|
| `model` | no | **new** | A `ModelOption.id` ([data-model.md](../data-model.md)). Missing or blank means `free`. |
| `apiKey`, `prompt`, `existingCharacter`, `messages` | as today | — | Unchanged. |

## Validation order

1. Missing key: **400** `{ error: 'Missing API key', ... }`. Unchanged, and still checked first.
2. Unknown `model`: **400** `{ error: 'Unknown model', details: 'Choose a model from the list and try again.' }`. OpenRouter is never called.
3. Otherwise, OpenRouter is called with `models` set to the option's `openRouterModels`.

## OpenRouter error mapping (research R4)

| OpenRouter | Response | `details` |
|---|---|---|
| 401 / 403 | 401 | Unchanged. |
| 402, player key | **402** `{ error: 'Out of credit' }` | "Your OpenRouter account is out of credit. Add credit at openrouter.ai/settings/credits, or switch to Free models." |
| 402, shared key | **402** `{ error: 'Out of credit' }` | "The shared credit has run out. Switch to Free models, or enter your own OpenRouter API key." |
| 404 / 502 / 503, paid option | **503** `{ error: 'Model unavailable' }` | "{label} is unavailable right now. Switch to Free models or try again later." |
| other | 500 | Unchanged. |

The page already shows `details` when a request fails, so these messages reach the player with no page changes.

## Logging

The existing "Received Form Data" log line gains `model: <id>`. It must never log the key.
