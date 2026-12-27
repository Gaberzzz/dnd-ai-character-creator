# Data Model: Model Selection and Collapsible API Key

Nothing in this feature is saved, and there's no database. These are the in-code shapes.

## ModelOption

One entry in the model list, defined in `app/utils/models.ts` (research R1).

| Field | Type | Rule |
|---|---|---|
| `id` | `'free' \| 'sonnet-5.6'` | Unique. This is the value the page sends as `model`. |
| `label` | string | The dropdown text, e.g. "Free models (default)" or "Claude Sonnet 5.6 (paid)". |
| `cost` | `'free' \| 'paid'` | Shown in the label (FR-004). Paid options get the 503 unavailable mapping (R4). |
| `openRouterModels` | non-empty string[] | Sent as OpenRouter's `models`, in fallback order. |

**The list (FR-002)**, exactly two entries, in this order:

| id | label | cost | openRouterModels |
|---|---|---|---|
| `free` | Free models (default) | free | `z-ai/glm-5.3:free`, `prime-intellect/intellect-4:free`, `openrouter/free` |
| `sonnet-5.6` | Claude Sonnet 5.6 (paid) | paid | `anthropic/claude-sonnet-5.6` |

`DEFAULT_MODEL_ID = 'free'` (FR-003).

The module exports a lookup, `findModelOption(id: string): ModelOption | undefined`. If it returns `undefined`, the route answers 400.

## Selected model (page state)

- Kept as `modelId` state in `useCharacterGenerator`, starting at `DEFAULT_MODEL_ID`.
- It changes only when the player picks another option.
- It resets on page load, because it is never saved (FR-012).
- It is sent with every `/api/character` request: new characters, level-ups and clarification answers (FR-005).

## Key source (server, per request)

Worked out the same way as today:
- A non-blank player `apiKey` gives `player`.
- Otherwise, a set `OPENROUTER_API_KEY` gives `shared`.
- Otherwise, the route answers 400 Missing API key.

The key source chooses the wording of the 402 message (R4). It is never sent back with the key itself.

## Key field state (ApiKeyInput)

| Shared key? | Starts as | After clicking the button |
|---|---|---|
| yes | `collapsed`: button only | `expanded`: field shown, and it stays open for the rest of the visit |
| no | `expanded`: field shown, labelled required, no button | — |
