# Implementation Plan: Play Style Suggestion

**Branch**: `claude/fervent-rubin-pcq6q0` (spec dir `005-play-style-suggestion`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-play-style-suggestion/spec.md`

## Summary

Each generated character gets a short play style from the AI, shown at the top of the character sheet's Actions tab. Level-ups refresh it, and players can edit it.

**Technical approach**:
- **One new optional field:** `CharacterData.playStyle`, a plain string.
- **Same AI request:** both system prompts ask for `playStyle` as the last key of the reply, so the model writes it after choosing features and spells. No extra call is made.
- **Server:** `completeDraft` and `applyLevelUp` copy the field when it holds usable text. Otherwise they leave it out (new character) or keep the old text (level-up).
- **Sheet:** a new `PlayStyleSection` component sits at the top of `ActionsTab`, which is the tab open by default.
- **Saving:** export and import already pass the whole character object through, so they need no change.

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

**Scale/Scope**: 5 app files changed, 1 component added, 3 test files extended, 1 test file added, and the README updated.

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
├── research.md          # Phase 0: decisions R1–R7
├── data-model.md        # Phase 1: the playStyle field and its rules
├── quickstart.md        # Phase 1: validation guide
├── contracts/
│   ├── ai-replies.md    # What the model must return (adds to 004's contract)
│   └── sheet-ui.md      # Play Style section behavior
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── types/character.ts                       # add playStyle?: string
├── utils/
│   ├── characterPrompt.ts                   # ask for playStyle in both prompts
│   └── characterDraft.ts                    # read it in completeDraft and applyLevelUp
└── components/character-sheet/
    ├── PlayStyleSection.tsx                 # NEW: view, edit and hidden states
    └── ActionsTab.tsx                       # render PlayStyleSection first

tests/
├── characterDraft.test.ts                   # EXTEND: present, missing, malformed, level-up replace/keep
├── api.character.test.ts                    # EXTEND: field reaches the browser, still one AI call
├── fixtures/drafts.ts                       # EXTEND: playStyle in the sample replies
└── playStyleSection.test.ts                 # NEW: view, edit and hidden states

README.md                                    # mention Play Style under the Actions tab
```

`characterMigration.ts`, `useCharacterSheet.ts`, `useCharacterGenerator.ts` and `api.character.tsx` need no change: each passes the whole character object along.

**Structure Decision**: this is the existing single React Router app. The section gets its own component because `ActionsTab.tsx` is already long, and a small component can be tested by itself.

### Order of work (suggested; tasks.md will refine it)

1. Add the type.
2. **Story 1:** new-character prompt, `completeDraft`, the section's view state, and tests.
3. **Story 2:** level-up prompt, `applyLevelUp`, and tests.
4. **Story 3:** the section's edit state, and tests.
5. README, `pnpm check`, then the manual runs in [quickstart.md](./quickstart.md).

Stories 2 and 3 are independent of each other.

## Open Decision: level-ups can't be started from the app

The sheet has no Level Up button. `CharacterSheetHeader` accepts an `onLevelUp` callback but never uses it, and the git history shows no button that ever called it. The level-up code behind it works, but players can't reach it.

**Effect on this feature**: Story 2 can be built and tested through the API, but players won't see it until a button exists.

**Default in this plan**: the button is left out, because the spec doesn't ask for it and it would switch on a whole flow.

**If it is added**: it must pass the sheet's current character. `character-generator.tsx` currently passes `characterData`, the character as first opened, so edits and files imported on the sheet would be lost at level-up. That would include an edited play style, which breaks FR-010.

## Risks

| Risk | Mitigation |
|---|---|
| The play style names abilities the character doesn't have | The prompt limits it to abilities in the same reply, and the field comes last. Measured in quickstart step 3 (SC-002). |
| A free model skips the field | Generation still succeeds and the section is hidden. Measured in quickstart step 3 (SC-001). |
| On level-up, the model treats an unchanged play style as a field to leave out | The prompt says to always include `playStyle`. The old text is kept if it doesn't. |
| Longer replies slow generation | About 160 extra tokens at 120 words. Measured in quickstart step 4 (SC-005). |

## Complexity Tracking

No constitution violations to justify.
