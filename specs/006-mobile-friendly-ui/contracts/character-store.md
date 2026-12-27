# Contract: Character store

`app/utils/characterStore.ts`. Functions take the storage object as an argument, so tests can pass a fake. None of them throws.

| Function | Returns |
|---|---|
| `parseCharacter(input: unknown)` | `{ ok: true, character }` or `{ ok: false, reason: string }` |
| `readLastCharacter(getStorage)` | `{ status: 'found', character, view }`, `{ status: 'empty' }`, `{ status: 'unreadable' }` or `{ status: 'unavailable' }` |
| `writeLastCharacter(getStorage, character)` | `true` if stored |
| `writeLastView(getStorage, view)` | `true` if stored |

`getStorage` is a function such as `() => window.localStorage`, because merely touching `localStorage` throws when the browser blocks it.

## What the player sees

| Result | App behavior | Message |
|---|---|---|
| `found`, view `sheet` | Opens the sheet | none |
| `found`, view `generator` | Generator page with a button: "Reopen {name}" | none |
| `empty`, `unavailable` | Generator page as today | none, until there is a character that can't be stored |
| `unreadable` | Generator page. The stored text is kept until another character replaces it. | "Your last character couldn't be read. If you exported it, you can import it here." |
| A character write returns `false` (blocked or full storage) | Works as today | "This browser isn't saving your character. Export it to keep your changes." |

A message appears once per visit, can be dismissed, and never blocks the page.

## When writes happen

- **Character:** whenever the committed character changes ([data-model.md](../data-model.md)). Opening or restoring the sheet without a change writes nothing. A newly generated or imported character counts as a change.
- **View:** when the sheet opens, when the player goes back, and when a level-up starts.
- The OpenRouter key is never stored.
