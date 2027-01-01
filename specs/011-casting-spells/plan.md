# Implementation Plan: Casting Spells

**Branch**: `claude/speckit-specify-phase-4-5dd229` (spec dir `011-casting-spells`) | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-casting-spells/spec.md`

## Summary

Casting becomes one action: choose how, spend the slot, and get the right rolls for that level. The sheet keeps the concentration spell in view and asks for its saves. Slots and points show what is left.

**Technical approach**:
- **Bigger dice**: read from the "At Higher Levels" text that spells already carry. In a trial on the SRD, all 35 amounts it read matched the official tables, and 8 unclear ones fall back to the text and a note.
- **Rolls of a spell**: one pure function decides them for both tabs, which also fixes the missing damage buttons and the false healing.
- **Concentration**: one optional field on the character, with the saves that are due.
- **Casting**: one pure play change, so phase 3's undo covers it.
- **Screen**: concentration uses the status row that shows at 0 HP today. The two never need it together.

Decisions are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7, Tailwind CSS 4, lucide-react. No new dependencies.

**Storage**: one optional field on the character, kept in the browser and in JSON files with the rest of it.

**Testing**: Vitest 4 for units and rendered components, Playwright for play. Full gate: `pnpm check`. All 841 unit tests pass before the change.

**Target Platform**: desktop and mobile browsers; server on Vercel or Node.

**Project Type**: web application (one React Router app). The Owlbear extension isn't changed.

**Performance Goals**: none beyond today's. Changes show at once, and casting makes no network request.

**Constraints**:
- Characters without the new field open and export unchanged.
- HP, temporary HP and death saves come out as today.
- Both PDFs stay the same, except that cantrip damage matches the sheet.
- No server route and no shared roll format changes.
- Nothing overflows at 320 pixels, and touch targets are at least 44×44. All six saves stay in view at 375×667.

**Scale/Scope**: 6 app files added, 14 changed; 4 test files added, 8 extended, plus the SRD fixture.

There are no NEEDS CLARIFICATION items.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default.** The plan follows the "Rules for every phase" in `docs/play-experience-roadmap.md`.

**Post-design re-check**: the design adds no dependency, service or AI call, and the saved field is optional. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/011-casting-spells/
├── plan.md                  # This file
├── research.md              # Phase 0: decisions R1–R12
├── data-model.md            # Phase 1: concentration, ways to cast, growth, rolls
├── quickstart.md            # Phase 1: validation guide
├── contracts/
│   ├── play-rules.md        # Functions, growth and roll tables, undo descriptions
│   └── sheet-ui.md          # Cast, status row, slots, messages
├── checklists/requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── types/character.ts                     # concentratingOn
├── utils/
│   ├── spellGrowth.ts                     # NEW: reads and applies growth, cantrips
│   ├── spellRolls.ts                      # NEW: rolls, notes, ways to cast
│   ├── concentration.ts                   # NEW: DC, saves, ending, messages
│   ├── spellAttackConfig.ts               # corrected entries; guesses from descriptions removed
│   ├── playChanges.ts                     # castSpell, damage, long rest
│   ├── lifeState.ts                       # settling also ends concentration
│   ├── undo.ts                            # covers concentratingOn
│   ├── characterStore.ts                  # checks the new field when loading
│   ├── characterUtils.ts                  # spellcasting ability by its first three letters
│   └── pdfFieldMapping.ts                 # cantrip damage at the character's level
├── hooks/useCharacterSheet.ts             # cast, last cast, concentration handlers
├── routes/character-sheet.tsx             # passes them on
└── components/
    ├── SpellEntry.tsx                     # takes the spell; Cast; unused edit mode removed
    └── character-sheet/
        ├── CastPicker.tsx                 # NEW: ways to cast, warning
        ├── ConcentrationPanel.tsx         # NEW: end, passed, failed
        ├── ResourceTracker.tsx            # NEW: markers, "left", Use and Restore
        ├── StatusBar.tsx                  # concentration in row 1
        ├── SpellsTab.tsx                  # uses the above
        └── ActionsTab.tsx                 # cantrips with Cast

tests/
├── spellGrowth.test.ts                    # NEW
├── spellRolls.test.ts                     # NEW
├── concentration.test.ts                  # NEW
├── fixtures/srdSpells.ts                  # EXTEND: texts and tables used in the tests
├── playChanges.test.ts                    # EXTEND
├── undo.test.ts                           # EXTEND
├── lifeState.test.ts                      # EXTEND
├── characterStore.test.ts                 # EXTEND
├── characterDraft.test.ts                 # EXTEND
├── pdfFieldMapping.test.ts                # EXTEND
└── e2e/
    ├── casting.spec.ts                    # NEW
    ├── layout.spec.ts                     # EXTEND: list open, concentrating with a save due
    └── touch.spec.ts                      # EXTEND: the same, for target sizes

README.md                                  # casting and concentration
docs/play-experience-roadmap.md            # mark phase 4 when it merges
```

**Structure Decision**: this is the existing single React Router app. Rules go in pure functions under `app/utils`, so they can be tested without a browser.

### Order of work (suggested; tasks.md will refine it)

1. **Foundation**: `spellRolls` at the spell's own level, with the corrected data, and `SpellEntry` taking a spell. This alone fixes missing damage buttons and false healing.
2. **Story 2**: what is left. Small, and separate from the rest.
3. **Story 1**: ways to cast, `castSpell`, the last cast.
4. **Story 3**: the saved field, damage, saves, the status row, undo.
5. **Story 4**: growth for slots, then cantrips and the PDFs.
6. **Story 5**: ritual and no slot.
7. **Story 6**: the save's ability with the current DC.
8. `pnpm check`, then [quickstart.md](./quickstart.md).

Stories 2 and 4 need only the foundation. Stories 3 and 5 need story 1. Stories 1, 3 and 5 all change the hook and `SpellEntry.tsx`, so do them one after the other.

## Risks

| Risk | Mitigation |
|---|---|
| A text is read wrongly and gives believable wrong dice | It needs exactly one increase, and fails to "unknown". The tests compare it with the SRD's own tables. |
| Fixing the rolls changes spells that players already use | `spellRolls` has a test for each kind, and quickstart part 3 covers the corrected ones. |
| The sheet offers damage for a spell where it is incidental, such as Dimension Door | Accepted: the spec asks for a roll for all readable damage, and the player decides what to roll. |
| A new way to reach 0 HP forgets concentration | `settleLifeState` and `applyDamage` are the only two places, and a test goes through every play change and checks the invariant. |
| `StatusBar` and the hook grow hard to follow | The panel, the list and the trackers are their own components, and the rules are outside the hook. |

## Complexity Tracking

No constitution violations to justify.
