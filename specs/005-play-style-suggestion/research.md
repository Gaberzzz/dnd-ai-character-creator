# Research: Play Style Suggestion

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-27

All findings come from reading the current code.

## R1. Ask for it in the existing AI request

**Decision**: Add `playStyle` to the reply shapes in both system prompts.

**Rationale**: FR-005 rules out a second request. The model has just chosen the build, so it already has the context it needs.

**Alternatives considered**:
- *A second request after the character is complete.* It could see the final sheet, but it breaks FR-005 and adds a full round trip.
- *Build the text in code from class and role tables.* It would be instant, but generic. It couldn't follow the player's prompt, and the request was for the AI to write it.

## R2. One plain string, in a single paragraph

**Decision**: `playStyle` is one string. The prompt asks for a single paragraph covering combat role, a typical turn and strengths outside combat.

**Rationale**:
- The sheet's other free text is stored as plain strings, so editing and saving work the same way.
- A paragraph needs no line breaks. Models sometimes put raw line breaks inside JSON strings, and `parseModelReply` can't recover from that, so the whole generation would fail.

**Alternatives considered**:
- *An object with `role`, `combat` and `outsideCombat`.* It gives tidier headings, but needs three inputs, more validation, and handling for partly filled replies.
- *Markdown.* The app has no renderer for it.

## R3. Put it last in the reply

**Decision**: `playStyle` is the last key of the new-character reply. In a level-up reply it is a top-level key after `remove`, not part of `set`.

**Rationale**: Models write JSON in order. When the field comes last, the features, spells and attacks it refers to are already written (FR-003). Inside `set`, it would be written before the level-up's new features and spells.

**Fallback**: the server also accepts `set.playStyle`, because a model may put it there with the other changed fields.

**Trade-off**: if a reply is cut off, the last field is lost first. A cut-off reply already fails to parse, so the position makes no difference.

## R4. Ignore anything that isn't usable text

**Decision**: Accept only a string that is non-empty after trimming. Otherwise a new character has no `playStyle`, and a level-up keeps the existing one. The field is handled separately instead of joining `STRING_FIELDS`.

**Rationale**: `STRING_FIELDS` converts any value with `String()`. An object would show as `[object Object]`, and an empty string in a level-up would erase the old text, against FR-010.

## R5. No length limit in code

**Decision**: State the 120-word limit in the prompt and don't cut longer text.

**Rationale**: Cutting text can leave half a sentence, and the spec says longer text must stay readable. The tab already scrolls.

## R6. Show it at the top of the Actions tab

**Decision**: A new `PlayStyleSection` is the first item in `ActionsTab`.

**Rationale**: `useCharacterSheet` opens on `actions`, so this meets FR-007 with no clicks.

**Alternatives considered**:
- *Background tab.* It holds similar text, but needs a click.
- *Sheet header.* It is visible on every tab, but the header is already full.

## R7. Test the section without a browser

**Decision**: Render `PlayStyleSection` with `renderToStaticMarkup` and check the HTML. Use `createElement` in a `.test.ts` file.

**Rationale**: It covers the view, edit and hidden states using packages already installed, and matches Vitest's current `tests/**/*.test.ts` pattern. Typing into the field is checked by hand in the quickstart.

**Alternatives considered**: *Testing Library with jsdom.* It could simulate typing, but adds two dependencies for one text box.
