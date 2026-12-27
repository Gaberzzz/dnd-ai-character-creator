# Implementation Plan: Play Style Suggestion

**Branch**: `claude/fervent-rubin-pcq6q0` (spec dir `005-play-style-suggestion`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-play-style-suggestion/spec.md`

## Summary

Each generated character gets a short play style from the AI, shown at the top of the character sheet's Actions tab. Level-ups refresh it, and players can edit it. The sheet also gains a Level Up button, and every level-up starts on the free models.

**Technical approach**:
- **One new optional field:** `CharacterData.playStyle`, a plain string.
- **Same AI request:** both system prompts ask for `playStyle` as the last key of the reply, so the model writes it after choosing features and spells. No extra call is made.
- **Server:** `completeDraft` and `applyLevelUp` copy the field when it holds usable text. Otherwise they leave it out (new character) or keep the old text (level-up).
- **Sheet:** a new `PlayStyleSection` component sits at the top of `ActionsTab`, which is the tab open by default.
- **Saving:** export and import already pass the whole character object through, so they need no change.
- **Level Up button:** the header calls the existing level-up flow with the character as shown, and the flow resets the model choice to Free.

Research decisions are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22 (`engines: >=22 <23`)

**Primary Dependencies**: React 19, React Router 7 (framework mode, SSR), Tailwind CSS 4, OpenRouter chat completions over `fetch`. No new dependencies.

**Storage**: none on the server. Characters live in browser state and in exported JSON, which gains one optional field.

**Testing**: Vitest 4 (`environment: node`, `tests/**/*.test.ts`), with `fetch` stubbed. The component is tested by rendering it to static HTML with `react-dom/server`, which is already installed. Full gate: `pnpm check`.

**Target Platform**: Vercel serverless functions, or `react-router-serve` on Node.

**Project Type**: web application (one React Router app with a server action).

**Performance Goals**: still 1 AI request per character, and median generation time up by no more than 10% (SC-005).

**Constraints**:
- At most 120 words, by instruction only. Longer text is shown in full (spec Edge Cases).
- A missing or malformed play style must never fail a request.
- Characters saved without the field must keep working.

**Scale/Scope**: 8 app files changed, 1 component and 1 helper added, 4 test files extended, 3 test files added, and the README updated.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the repo's working norms:
- **CI gate:** `pnpm check` must pass.
- **Tests stay offline:** no test reaches a real external service.
- **One source for AI instructions:** they live only in `characterPrompt.ts` (spec 004, FR-008).

**Post-design re-check**: the design adds no dependency, service or AI call. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/005-play-style-suggestion/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R11
├── data-model.md        # Phase 1: the playStyle field and its rules
├── quickstart.md        # Phase 1: validation guide
├── contracts/
│   ├── ai-replies.md    # What the model must return (adds to 004's contract)
│   ├── sheet-ui.md      # Play Style section behavior
│   └── level-up-ui.md   # Level Up button and flow
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── types/character.ts                       # add playStyle?: string
├── utils/
│   ├── characterPrompt.ts                   # ask for playStyle in both prompts
│   ├── characterDraft.ts                    # read it in completeDraft and applyLevelUp
│   └── levelUpStart.ts                      # NEW: request text and default model for a level-up
├── hooks/useCharacterGenerator.ts           # start, cancel, finish and import rules for level-ups
├── routes/
│   ├── character-sheet.tsx                  # pass the current character to onLevelUp
│   └── character-generator.tsx              # hand that character to startLevelUp
└── components/character-sheet/
    ├── PlayStyleSection.tsx                 # NEW: view, edit and hidden states
    ├── ActionsTab.tsx                       # render PlayStyleSection first
    └── CharacterSheetHeader.tsx             # Level Up button

tests/
├── characterDraft.test.ts                   # EXTEND: present, missing, malformed, level-up replace/keep
├── api.character.test.ts                    # EXTEND: field reaches the browser, still one AI call
├── characterMigration.test.ts               # EXTEND: play style survives export and import
├── fixtures/drafts.ts                       # EXTEND: playStyle in the sample replies
├── playStyleSection.test.ts                 # NEW: view, edit and hidden states
├── levelUpButton.test.ts                    # NEW: shown, hidden in edit mode, disabled at level 20
└── levelUpStart.test.ts                     # NEW: free model and request text

README.md                                    # Play Style under the Actions tab; Level Up step
specs/003-model-selection/spec.md            # note that FR-016 replaces part of its FR-012
```

`characterMigration.ts`, `useCharacterSheet.ts` and `api.character.tsx` need no change: each passes the whole character object along.

**Structure Decision**: this is the existing single React Router app. The section gets its own component because `ActionsTab.tsx` is already long, and a small component can be tested by itself.

### Order of work (suggested; tasks.md will refine it)

1. Add the type.
2. **Story 1:** new-character prompt, `completeDraft`, the section's view state, and tests.
3. **Story 2:** level-up prompt, `applyLevelUp`, and tests.
4. **Story 4:** the button and the flow changes under "Level Up button", tests, and a browser check with stubbed AI replies.
5. **Story 3:** the section's edit state, and tests.
6. README, `pnpm check`, then the manual runs in [quickstart.md](./quickstart.md).

Stories 2, 3 and 4 can be built independently. Players see Story 2 only once Story 4 is in, so release them together.

## Level Up button

The level-up flow exists, but nothing in the app calls it: `CharacterSheetHeader` accepts `onLevelUp` and never uses it. The button connects the two. Making the flow reachable also exposes gaps that must be fixed with it:

| Gap today | Change |
|---|---|
| `onLevelUp` passes `characterData`, the character as first opened, so edits and files imported on the sheet are lost | The sheet passes its current character, and `startLevelUp` stores it as `characterData` |
| The model stays as last chosen, so a level-up could spend credit | `startLevelUp` sets the model to `DEFAULT_MODEL_ID` |
| Cancel leaves the player on the generator page with no way back to the sheet | Cancel shows the sheet again |
| Cancel leaves a running request going, so the reply could still replace the character. The request has no time limit, so it could also hang | Cancel stops the request and ignores a late reply |
| Importing a file on the generator page doesn't end a pending level-up | Import clears the level-up |
| A file can be imported while a request is running, and the reply then replaces it | Importing a valid file stops the request and ignores a late reply |
| After a failed follow-up answer, trying again adds to the old conversation | A new submit starts a new conversation |
| The level-up request text stays in the prompt box afterwards | It is cleared when the level-up ends |

Behavior is specified in [contracts/level-up-ui.md](./contracts/level-up-ui.md).

## Risks

| Risk | Mitigation |
|---|---|
| The play style names abilities the character doesn't have | The prompt limits it to abilities in the same reply, and the field comes last. Measured in quickstart step 3 (SC-002). |
| A free model skips the field | Generation still succeeds and the section is hidden. Measured in quickstart step 3 (SC-001). |
| On level-up, the model treats an unchanged play style as a field to leave out | The prompt says to always include `playStyle`. The old text is kept if it doesn't. |
| The level-up flow has never been reachable from the sheet, so it may have more gaps | The flow is checked in a real browser with stubbed AI replies, then by hand with a real model in quickstart step 6. |
| Longer replies slow generation | About 160 extra tokens at 120 words. Measured in quickstart step 4 (SC-005). |

## Complexity Tracking

No constitution violations to justify.
