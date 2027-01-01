# Implementation Plan: Dropping to 0 HP and Status

**Branch**: `claude/speckit-specify-phase-3-0614d3` (spec dir `010-zero-hp-status`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/010-zero-hp-status/spec.md`

## Summary

At 0 HP the sheet says that the character is dying, and tracks death saves, further damage and healing. Conditions, exhaustion and Inspiration stay in view beside HP, and one tap undoes a mistake.

**Technical approach**:
- **Life state**: worked out from HP and the saved marks, never saved itself, so the two can't disagree.
- **Rules**: pure functions, like today's play changes.
- **Undo**: a list of the last 10 changes, each with the old values of only the fields it changed.
- **Death save**: phase 2's d20 roll with no modifier, so advantage, badges, history and sharing already work.
- **Screen**: one pinned status bar for every width, between the vitals strip and the advantage bar.

Decisions are in [research.md](./research.md). The bar was mocked up in the running app and measured.

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7, Tailwind CSS 4, lucide-react. No new dependencies.

**Storage**: four optional fields on the character, kept in the browser and in JSON files with the rest of it. The undo list lasts until the sheet closes.

**Testing**: Vitest 4 for units and rendered components, Playwright for play. Full gate: `pnpm check`. All 671 unit tests pass before the change.

**Target Platform**: desktop and mobile browsers; server on Vercel or Node.

**Project Type**: web application (one React Router app). The Owlbear extension isn't changed.

**Performance Goals**: none beyond today's. Changes show at once.

**Constraints**:
- Above 0 HP, damage, healing and temporary HP give today's numbers.
- Characters without the new fields open and export unchanged. Both PDFs stay the same.
- `/api/rolls` and the Owlbear extension don't change.
- The dying state and all six saves fit at 375×667 pixels. Nothing overflows at 320, and touch targets are at least 44×44.

**Scale/Scope**: 7 app files added, 12 changed; 4 test files added, 7 extended.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the "Rules for every phase" in `docs/play-experience-roadmap.md`.

**Post-design re-check**: the design adds no dependency, service or AI call. The saved fields are optional. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/010-zero-hp-status/
├── plan.md                  # This file
├── research.md              # Phase 0: decisions R1–R11
├── data-model.md            # Phase 1: saved fields, life state, undo entries
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   ├── play-rules.md        # Functions, damage table, undo descriptions
│   └── sheet-ui.md          # Status bar, panels, messages
├── checklists/requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── types/character.ts                     # four optional fields
├── utils/
│   ├── lifeState.ts                       # NEW: state, marks, settling
│   ├── undo.ts                            # NEW: record, undo, what edits break
│   ├── conditions.ts                      # NEW: names, reminders, exhaustion text
│   ├── playChanges.ts                     # damage at 0, rest, conditions, Inspiration
│   ├── diceRoller.ts                      # rollDeathSave
│   ├── characterStore.ts                  # checks the new fields when loading
│   └── characterDraft.ts                  # settles the life state after a level-up
├── hooks/useCharacterSheet.ts             # undo list, death saves, notices
├── routes/character-sheet.tsx             # status bar, announcement
└── components/character-sheet/
    ├── StatusBar.tsx                      # NEW: both rows
    ├── DeathSavesPanel.tsx                # NEW: marks by hand
    ├── ConditionsPanel.tsx                # NEW: list with reminders
    ├── DamageCritSwitch.tsx               # NEW: used in both HP controls
    ├── VitalsStrip.tsx                    # crit on damage, temp HP focus
    ├── CombatStatsBar.tsx                 # the same on desktop
    ├── CharacterSheetHeader.tsx           # long rest tooltip
    ├── RollToast.tsx                      # critNotice becomes rollNotice
    └── SpellsTab.tsx                      # scroll margin

tests/
├── lifeState.test.ts                      # NEW
├── undo.test.ts                           # NEW
├── conditions.test.ts                     # NEW
├── playChanges.test.ts                    # EXTEND
├── diceRoller.test.ts                     # EXTEND
├── characterStore.test.ts                 # EXTEND
├── characterDraft.test.ts                 # EXTEND
├── pdfFieldMapping.test.ts                # EXTEND
└── e2e/
    ├── status.spec.ts                     # NEW
    ├── layout.spec.ts                     # EXTEND: dying with conditions
    └── touch.spec.ts                      # EXTEND: the same, for target sizes

README.md                                  # death saves, conditions, undo
docs/play-experience-roadmap.md            # mark phase 3 when it merges
```

**Structure Decision**: this is the existing single React Router app. Rules go in pure functions under `app/utils`, so they can be tested without a browser.

### Order of work (suggested; tasks.md will refine it)

1. **Foundation**: types, loading checks, life state, an empty status bar and the announcement.
2. **Story 1**: reaching 0 HP, the death save roll, row 1, marks by hand.
3. **Story 2**: damage and healing at 0 HP, outright death, the crit switch.
4. **Story 3**: undo, in every handler that makes a covered change.
5. **Story 4**: conditions and exhaustion, with the rest.
6. **Story 5**: Inspiration.
7. `pnpm check`, then [quickstart.md](./quickstart.md).

Story 2 needs story 1. Stories 3, 4 and 5 need only the foundation, but all of them change the hook and `StatusBar.tsx`, so do them one after the other. Undoing a rest's exhaustion is tested once stories 3 and 4 are both in.

## Risks

| Risk | Mitigation |
|---|---|
| The pinned area takes more of a phone: 155 pixels instead of 102, and about 209 while dying | At most two condition names, and a single row above 0 HP. Layout tests check the saves and overflow while dying. |
| A new kind of play change forgets to offer undo | `applyPlayChange` takes the description as a required argument, or `null` on purpose. A test goes through every covered change. |
| Undo restores a value that an edit made wrong | Edits to HP or classes empty the list. Edit mode has no field for anything else that undo restores. |
| A reminder states a rule wrongly | Check each one against the SRD 5.2, and have the user read them before merging. |
| Old death saves come back later | One function clears them, called at every place where HP can rise, with a test for each. |
| A death save is rolled twice by a double tap | As with every roll today, two taps are two rolls. Undo takes the second back. |

## Complexity Tracking

No constitution violations to justify.
