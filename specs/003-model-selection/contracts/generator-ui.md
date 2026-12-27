# Contract: Generator page controls

## Layout

The model control and the key control sit on one row, where the key field is today. On narrow screens they wrap onto two lines.

```text
[ Model: Free models (default) ▾ ]   [ Input your own OpenRouter API key? ]
```

After the button is clicked:

```text
[ Model: Free models (default) ▾ ]
OpenRouter API Key (optional):
[ sk-or-v1-...                         👁 ]
Leave blank to use the shared key, or use your own. Get your API key from openrouter.ai
```

## ModelSelect

| Prop | Type | Notes |
|---|---|---|
| `value` | `ModelOption['id']` | The selected id. |
| `onChange` | `(id) => void` | Called when the player picks an option. |
| `disabled` | boolean | Set while a request is running, so the model can't change mid-request. |

It renders a labelled native `<select>` ("Model:") with one `<option>` per `MODEL_OPTIONS` entry, using each entry's `label`.

## ApiKeyInput

| Prop | Change |
|---|---|
| `optional` | Existing. Now also decides the starting state: `true` starts collapsed, `false` starts expanded with the label "OpenRouter API Key (required):". |
| others | Unchanged. |

- When collapsed, it renders only a button with the exact text "Input your own OpenRouter API key?".
- Clicking the button expands it for the rest of the visit. There's no collapse control.
- When expanded, it shows today's field, the show/hide toggle and the openrouter.ai link, unchanged.
