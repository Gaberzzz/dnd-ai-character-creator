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

## R8. Reset the model when a level-up starts

**Decision**: `startLevelUp` calls `setModelId(DEFAULT_MODEL_ID)`. The model selector stays visible and usable, and the choice isn't restored afterwards.

**Rationale**: The level-up page already shows the selector, so the player sees which model will run and can change it. Follow-up questions send the same `modelId`, so one choice covers the whole level-up. `DEFAULT_MODEL_ID` is `free`, and the server already falls back to it.

**Effect on feature 003**: its FR-012 kept the choice through level-ups. The user's later request replaces that part (spec FR-016).

**Alternatives considered**:
- *A separate model setting for level-ups.* It needs a second piece of state to do what one reset does.
- *Force the free models on the server for level-ups.* The request was for a default, so the player must still be able to choose.

## R9. Pass the sheet's current character to the level-up

**Decision**: `onLevelUp` takes the character as an argument, and the sheet passes its own current state. `startLevelUp` also saves it as `characterData`.

**Rationale**: The sheet keeps its own copy, so the generator's copy goes stale after any edit, damage, rest or import. Saving it to `characterData` means Cancel reopens the same character.

**Alternatives considered**: *Send every sheet change up to the generator page.* It would also fix edits being lost through the sheet's Back button, but it is a larger change than this feature needs.

## R10. Stop the running request on Cancel or Import

**Decision**: Each request in `useCharacterGenerator` gets an `AbortController`, held in a ref. Cancel aborts it, and so does importing a valid file. A stopped request shows no error and changes no state.

**Rationale**: The AI request has no time limit, and characters live only in memory. If Cancel were disabled while loading, a request that hangs would force a reload, and an unexported character would be lost.

**Alternatives considered**:
- *Disable Cancel and Import while loading.* It is simpler, but has the problem above.
- *Add a time limit.* Free models vary a lot in speed, so any limit would cut off some slow but good replies. The player can decide when to stop waiting.

## R11. Test the level-up flow without new dependencies

**Decision**: Put the starting request text and model in a small pure function, `levelUpStart(character)`, and unit test it. Check the rest of the flow once in a real browser with a throwaway Playwright script and stubbed `/api/character` replies.

**Rationale**: The flow lives in a React hook, and the test setup has no browser environment. The free default is the part most worth protecting from later changes, because getting it wrong spends credit, so it gets a permanent test.

**Alternatives considered**: *Add Playwright or jsdom to the project.* It would make the whole flow a permanent test, but adds dependencies and CI time beyond this feature.
