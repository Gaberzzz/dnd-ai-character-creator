# Implementation Plan: Advantage, Crits and Easy Rolling

**Branch**: `claude/play-experience-roadmap-phase-2-84159e` (spec dir `009-advantage-crits-easy-rolling`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/009-advantage-crits-easy-rolling/spec.md`

## Summary

A player rolls any d20 with advantage or disadvantage, sees natural 20s and 1s at once, rolls crit damage with one tap, taps anywhere on a row to roll, and finds all six saves at the top of Stats on a phone.

**Technical approach**:
- **d20 rolls**: the four copied functions share one that knows the mode. The result's text says what happened, so other players and Owlbear see it without any change on their side.
- **Advantage**: one pinned bar for the whole sheet, which resets after one roll.
- **Crits**: a switch per attack, kept in the sheet's state. Dice are doubled after the formula is read, in one place.
- **Rows**: one `RollRow` button replaces the small die icons.
- **Saves**: a card for phones only.
- **Screen readers**: desktop gets a hidden announcement, because it has no pop-up today.

Decisions are in [research.md](./research.md). The bar and the saves card were mocked up in the running app and measured.

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7, Tailwind CSS 4, lucide-react. No new dependencies.

**Storage**: none. The roll mode and Crit switches last until the page is reloaded. Shared rolls stay in the server's memory, with one optional field added.

**Testing**: Vitest 4 for units and rendered components, Playwright for play. Full gate: `pnpm check`. All 608 unit tests pass before the change.

**Target Platform**: desktop and mobile browsers; server on Vercel or Node.

**Project Type**: web application (one React Router app), plus the Owlbear extension, which isn't changed.

**Performance Goals**: none beyond today's. Rolls are instant.

**Constraints**:
- Normal rolls keep today's breakdown text, apart from the natural 20 and 1 note.
- `/api/rolls` and the Owlbear extension don't change.
- Six saves fit at 375×667 pixels. Nothing overflows at 320 pixels, which the existing tests check, and touch targets are at least 44×44.

**Scale/Scope**: 4 app files added, 14 changed; 2 test files added, 6 extended.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the "Rules for every phase" in `docs/play-experience-roadmap.md`.

**Post-design re-check**: the design adds no dependency, service, saved data or AI call. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/009-advantage-crits-easy-rolling/
├── plan.md                  # This file
├── research.md              # Phase 0: decisions R1–R11
├── data-model.md            # Phase 1: roll mode, Crit switches, roll fields
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   ├── roll-results.md      # Result text, crit dice, shared rolls
│   └── sheet-ui.md          # Bar, rows, switch, saves, results
├── checklists/requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── utils/
│   ├── diceRoller.ts                      # rollD20 with modes, natural, crit damage
│   ├── critSwitches.ts                    # NEW: keys and transitions, as pure functions
│   ├── bonusDamageFeatures.ts             # doubled labels on a crit
│   └── theme.ts                           # style for rows that roll
├── hooks/useCharacterSheet.ts             # mode, switches, one helper for d20 rolls, initiative
├── routes/character-sheet.tsx             # bar on every width, desktop announcement
└── components/
    ├── SpellEntry.tsx                     # Crit switch on spell attacks
    └── character-sheet/
        ├── RollRow.tsx                    # NEW: a whole row as one button
        ├── RollModeBar.tsx                # NEW: Disadvantage, Normal, Advantage
        ├── SavingThrowsCard.tsx           # NEW: six saves, phones only
        ├── AbilityCardsPanel.tsx          # rows; saves hidden on phones
        ├── LeftStatsPanel.tsx             # the saves card first
        ├── ActionsTab.tsx                 # rows, Crit switch, keys
        ├── SpellsTab.tsx                  # passes the switch to spells
        ├── VitalsStrip.tsx                # initiative row
        ├── CombatStatsBar.tsx             # initiative row
        ├── RollToast.tsx                  # badge, crit line
        └── RollHistoryInlinePanel.tsx     # badge in both views

tests/
├── critSwitches.test.ts                   # NEW
├── diceRoller.test.ts                     # EXTEND
├── bonusDamageFeatures.test.ts            # EXTEND
├── actionsTab.test.ts                     # EXTEND; names now include the modifier
├── api.rolls.test.ts                      # EXTEND
└── e2e/
    ├── advantage-crits.spec.ts            # NEW
    ├── play.spec.ts                       # EXTEND; counts and desktop opacity change
    └── layout.spec.ts                     # EXTEND: six saves at 375×667

README.md                                  # advantage, crits
docs/play-experience-roadmap.md            # mark phase 2 when it merges
```

**Structure Decision**: this is the existing single React Router app. Rules go in pure functions under `app/utils`, so they can be tested without a browser.

### Order of work (suggested; tasks.md will refine it)

1. **Safety net**: tests that pin today's d20 and damage breakdowns.
2. **Story 1**: `rollD20` and modes, the hook's helper, the bar.
3. **Story 2**: `natural`, badges and the desktop announcement; then crit damage, the switches and bonus damage labels.
4. **Story 3**: `RollRow`, used in Stats, Actions and initiative.
5. **Story 4**: the saves card, built from `RollRow`.
6. **Story 5**: shared-roll tests. The text itself comes with stories 1 and 2.
7. `pnpm check`, then [quickstart.md](./quickstart.md).

Stories 1 and 3 are independent. Story 2 needs story 1, and story 4 needs story 3. Stories 2 and 3 both change `ActionsTab.tsx`, so do them one after the other.

## Risks

| Risk | Mitigation |
|---|---|
| The pinned area grows by 53 pixels, and covers headings after "Jump to spell level" | Raise the spell headings' scroll margin. The existing test only checks against 56 pixels, so it is tightened to the real height. |
| The pop-up covers the row or switch the player needs next | As today: it closes on a tap or after 6 seconds. The quickstart checks it during real play. |
| Long spell or weapon names squeeze the Crit switch at 320 pixels | The switch wraps to its own line. The layout tests cover 320 pixels. |
| A player forgets a Crit switch while rolling to-hit dice by hand | The switch is filled and says "×2 dice", and the result is named "Crit damage". |
| A bigger tap area means more accidental rolls | Scrolling never rolls. An accidental roll costs nothing except a used advantage setting. Smites keep their own list. |

## Complexity Tracking

No constitution violations to justify.
