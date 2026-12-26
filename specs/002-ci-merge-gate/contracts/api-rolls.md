# Contract: `POST /api/rolls` (input checks)

Only the error handling changes. Valid requests and every response body keep their current
shape, which Step 3's Durable Object move relies on.

## Request

`Content-Type: application/json`, with a body that is a `SharedRollResult` object. It must have
`id`, `timestamp` and `total`; `characterName` is optional.

## Responses

| Case | Status | Body | Stored? |
| ---- | ------ | ---- | ------- |
| Valid roll | 200 | `{ "success": true }` | yes; `characterName` defaults to `"Unknown"` |
| Missing `id`, `timestamp` or `total` | 400 | `{ "error": "Invalid roll data" }` | no |
| Body isn't valid JSON (for example `nope`) | **400** (was 500) | `{ "error": "Invalid roll data" }` | no |
| Body is JSON but not an object (`null`, `[]`, `5`) | **400** (was 500) | `{ "error": "Invalid roll data" }` | no |

## `GET /api/rolls?since=<ISO time>` (unchanged, tested)

Answers 200 with `{ "rolls": SharedRollResult[] }`, newest first. With `since`, only rolls
whose `timestamp` is later than it are returned.

# Contract: `POST /api/character` without a key (unchanged, tested)

| Case | Status | Body | Calls OpenRouter? |
| ---- | ------ | ---- | ----------------- |
| No `apiKey` field, or a blank one | 400 | `{ "error": "Missing API key", "details": "Enter your OpenRouter API key to generate a character." }` | no |
