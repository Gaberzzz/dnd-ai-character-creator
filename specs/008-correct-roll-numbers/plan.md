# Implementation Plan: Correct Roll Numbers

**Branch**: `claude/app-ui-ux-review-0c310e` (spec dir `008-correct-roll-numbers`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-correct-roll-numbers/spec.md`

## Summary

Every number the sheet shows or rolls matches the character: damage, healing, initiative, save-based attacks, smites and bonus damage.

**Technical approach**:
- **Damage**: a new parser reads a whole formula or refuses it. The d20 fallback is deleted. Rolls return `null` when the text can't be read, as `rollCustomFormula` already does.
- **Initiative**: one function, `initiativeOf`, is used by the sheet, the roll and both PDFs. The bonus is kept in `initiativeBonus`, which generated characters already carry.
- **Attacks**: the free-text bonus is read as a to-hit bonus, a save, or plain text.
- **Bonus damage**: worked out per attack, from the level of the class that grants it and a small weapon table.
- **Smites**: choices come from the character's real spell slots, and rolling spends one.
- **Unreadable text**: a new message at the bottom of the screen, at every width.

Saved characters aren't converted. The formula grammar and initiative rule were prototyped first. Decisions are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7, Tailwind CSS 4. No new dependencies.

**Storage**: the browser's saved character and exported JSON. One optional field, `initiativeBonus`, becomes an official part of the character. Generated characters already have it.

**Testing**: Vitest 4 for units and rendered components, Playwright for play. Full gate: `pnpm check`.

**Target Platform**: desktop and mobile browsers; server on Vercel or Node.

**Project Type**: web application (one React Router app), plus the Owlbear extension, which isn't changed.

**Performance Goals**: none beyond today's. Rolls are instant.

**Constraints**:
- Rolls that are right today keep the same breakdown text, because the Owlbear extension shows it.
- `/api/rolls` and the shape of a shared roll don't change.
- Touch targets stay at least 44×44 pixels, and nothing overflows at 360 pixels wide.

**Scale/Scope**: 4 app files added, 11 changed; 5 test files and 1 fixture added, 5 extended.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the repo's working norms and the "Rules for every phase" in `docs/play-experience-roadmap.md`: old characters still open, never guess a number, and PDF output stays the same except for corrected initiative.

**Post-design re-check**: the design adds no dependency, service, AI call or data conversion. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/008-correct-roll-numbers/
├── plan.md                  # This file
├── research.md              # Phase 0: decisions R1–R9
├── data-model.md            # Phase 1: character field, parsed shapes, rules
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   ├── damage-formula.md    # What can be read, results, messages
│   └── sheet-ui.md          # Attacks, smites, initiative, message
├── checklists/requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── types/character.ts                     # initiativeBonus
├── utils/
│   ├── damageFormula.ts                   # NEW: read a formula, or refuse it
│   ├── attacks.ts                         # NEW: to-hit bonus, save or plain text
│   ├── weapons.ts                         # NEW: weapon table and lookup by name
│   ├── diceRoller.ts                      # damage and healing use damageFormula; fallback removed
│   ├── bonusDamageFeatures.ts             # per attack, per class level, real slots
│   ├── characterDerive.ts                 # initiativeOf, withInitiative; keep the bonus on level-up
│   ├── spellAttackConfig.ts               # Prayer of Healing; alternate die from the main damage
│   └── pdfFieldMapping.ts                 # initiativeOf
├── hooks/useCharacterSheet.ts             # initiative, smite spending, unreadable rolls
├── routes/character-sheet.tsx             # roll with initiativeOf; show RollProblem
└── components/character-sheet/
    ├── RollProblem.tsx                    # NEW: the message
    ├── ActionsTab.tsx                     # save label, per-attack bonus damage, slots left
    ├── SpellsTab.tsx                      # alternate die
    └── RollHistoryInlinePanel.tsx         # long breakdowns wrap instead of being cut

tests/
├── damageFormula.test.ts                  # NEW
├── attacks.test.ts                        # NEW: attack text and weapon lookup
├── bonusDamageFeatures.test.ts            # NEW
├── actionsTab.test.ts                     # NEW: what each attack card offers
├── fixtures/samplePaladin.ts              # NEW: the quickstart's Paladin
├── diceRoller.test.ts                     # EXTEND; the "falls back to 1d20" test is replaced
├── characterDerive.test.ts                # EXTEND: initiative rules
├── pdfFieldMapping.test.ts                # EXTEND
├── api.character.test.ts                  # EXTEND: level-up keeps the bonus
└── e2e/
    ├── roll-numbers.spec.ts               # NEW
    └── edit-export.spec.ts                # EXTEND: edited initiative through JSON

README.md                                  # smites spend slots; how to write damage
docs/play-experience-roadmap.md            # mark phase 1 when it merges
```

**Structure Decision**: this is the existing single React Router app. Rules go in pure functions under `app/utils`, as `playChanges.ts` does, so they can be tested without a browser.

### Order of work (suggested; tasks.md will refine it)

1. **Safety net**: tests for breakdowns that are right today, so any change to them shows.
2. **Story 1**: `damageFormula`, then the roll functions, `RollProblem`, and the two spell fixes.
3. **Story 2**: `initiativeOf`, the edit and Dexterity handlers, level-up and the PDFs.
4. **Story 3**: `attacks.ts` and the attack card.
5. **Story 4**: smite choices from real slots, and spending them.
6. **Story 5**: `weapons.ts`, then bonus damage per attack and per class.
7. `pnpm check`, then [quickstart.md](./quickstart.md).

Stories 1, 2 and 3 are independent of each other. Story 4 needs story 1, and story 5 needs stories 1, 3 and 4.

## Risks

| Risk | Mitigation |
|---|---|
| The parser refuses damage that the AI writes in practice | Refusing is safer than a wrong number. The message shows the fix: put extra words in brackets. Quickstart step 3 tries real generated characters. |
| A magic weapon's name hides its type | Unknown weapons still offer bonus damage (FR-020). |
| An older character's initiative is out of date | It never goes below Dexterity plus the saved bonus, and the player can now edit it. |
| The message covers the phone's bottom bar or the roll pop-up | It sits above the bar, and the pop-up is at the top. An e2e test checks both. |

## Complexity Tracking

No constitution violations to justify.
