# Implementation Plan: Guided Level-Up Decisions

**Branch**: `claude/charming-fermi-6agi9k` (spec dir `008-guided-level-up`) | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-guided-level-up/spec.md`

## Summary

Level Up opens a form for the decisions the app can work out: class, hit points, and ASI or feat. The AI then fills in the rest, and a review shows every change before it is applied.

**Technical approach**:
- **Rules:** one pure module holds the rules tables, checks the form's choices and applies them. The form uses it for live results, and the server uses the same code for the real result.
- **Server:** `/api/character` receives the character, the choices and any answers so far. It applies the choices first, then asks the AI for everything else. The AI can no longer change class levels, hit points, hit dice or ability scores.
- **Questions:** each AI question has a kind (subclass, feat, spells or other). Subclass and feat answers are applied by the app, not the AI. If the AI skips one, the server asks it.
- **Review:** the browser compares the old and new character and lists the differences. Nothing is saved until the player applies them.
- **Spell slots:** `calculateSpellSlots` rounds correctly for one class, and by edition for several.
- **Edition:** a new optional `rulesEdition` field on the character. A missing one means 2024.

Decisions and sources are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7, Tailwind 4. No new dependencies.

**Storage**: browser storage and exported JSON, as today. Two optional fields are added: `rulesEdition` on the character and `hitDie` on a class.

**Testing**: Vitest 4 for rules, merge, route and rendered components; Playwright for the flow. Full gate: `pnpm check`. Tests stay offline.

**Target Platform**: Vercel serverless functions, or `react-router-serve` on Node; desktop and mobile browsers.

**Project Type**: web application (one React Router app).

**Performance Goals**: the form updates as the player types. Still one AI request per submit or answer.

**Constraints**:
- Works at 320px wide, with touch targets of at least 44px, as set by feature 006.
- Characters saved by any earlier version still load.
- New-character generation doesn't change.

**Scale/Scope**: about 5 new app files and 10 changed, with tests alongside.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the repo's working norms: `pnpm check` must pass, and tests stay offline.

**Post-design re-check**: no new dependency, service or extra AI call. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/008-guided-level-up/
├── plan.md                  # This file
├── research.md              # Phase 0: decisions R1–R12
├── data-model.md            # Phase 1: choices, answers, rules and calculations
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   ├── api-character.md     # Level-up request, responses and AI reply
│   └── level-up-ui.md       # Form, questions and review
├── checklists/requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── types/character.ts                 # rulesEdition, CharacterClass.hitDie
├── utils/
│   ├── levelUpRules.ts                # NEW: tables, validateChoices, resolveChoices, applyChoices
│   ├── characterDiff.ts               # NEW: what differs between two characters
│   ├── characterUtils.ts              # hit dice functions read a class's own hitDie; spell slot fix
│   ├── characterDraft.ts              # applyLevelUp ignores the values the app owns
│   ├── characterPrompt.ts             # level-up prompt and message rewritten
│   ├── characterStore.ts              # drop an invalid rulesEdition or hitDie
│   └── levelUpStart.ts                # starting choices and model instead of request text
├── hooks/
│   ├── useCharacterGenerator.ts       # level-up state moves out
│   └── useLevelUp.ts                  # NEW: form → question → review
├── components/
│   ├── LevelUpForm.tsx                # NEW
│   ├── LevelUpReview.tsx              # NEW
│   ├── ClarificationPanel.tsx         # text box always, several picks for spells
│   └── PromptInput.tsx                # new characters only
└── routes/
    ├── api.character.tsx              # level-up path takes choices and answers
    └── character-generator.tsx        # shows the form, question or review

tests/
├── levelUpRules, characterDiff, levelUpForm, spellSlots, hitDice      # NEW
├── characterDraft, api.character, characterStore, levelUpStart        # EXTEND
└── e2e/level-up.spec.ts               # NEW; replaces the level-up test in generator.spec.ts

README.md                              # describe the new steps
```

**Structure Decision**: this is the existing single React Router app. Rules live in one shared module, so the form and the server can't disagree.

### Order of work (suggested; tasks.md will refine it)

1. **Foundation:** types, `levelUpRules.ts` and the store checks, with table-driven tests over every class, level and edition.
2. **Server:** the merge, prompt and route, with tests where the AI's reply disagrees with the choices.
3. **Stories 1 and 2:** `useLevelUp` and the form.
4. **Story 5:** the question panel. It comes before the review because suggested feats need it.
5. **Story 3:** the diff and review.
6. **Stories 4 and 6:** the house rules and edition controls. Their rules are already in place from step 1.
7. **Story 7** (spell slots) needs only the edition field from step 1. It can be done and released at any point after that.
8. README, `pnpm check`, then [quickstart.md](./quickstart.md).

Release steps 2 to 5 together. The new server path doesn't accept the old browser request, and the form needs somewhere to send its result.

## Risks

| Risk | Mitigation |
|---|---|
| A free model leaves out a question's kind | The server guesses "spells" from the wording, and otherwise uses "other". Typed answers always work. |
| The AI never asks about new spells | The prompt lists it as a required question. The app has no spells-known tables, so it can't enforce this. The review shows which spells were added, and the player can go back and use the notes. |
| The AI misses a chosen spell or a feature | The review shows what is there. Quickstart step 4 checks this on the free models. |
| Armor class and attack numbers still come from the AI | Unchanged from today. The prompt asks for them when a score or the proficiency bonus changes, and the review shows old and new. |
| A page left open during the release sends the old request | The server answers 400 and asks the player to reload. |

## Complexity Tracking

No constitution violations to justify.
