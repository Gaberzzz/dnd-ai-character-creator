# Implementation Plan: Mobile-Friendly UI

**Branch**: `claude/optimistic-mayer-nvguk8` (spec dir `006-mobile-friendly-ui`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-mobile-friendly-ui/spec.md`

## Summary

Make the character sheet readable and playable on phones and tablets, and bring the last character back after a reload.

**Technical approach**:

- **One page, restyled by width:** the same components render at every size, and CSS breakpoints decide what shows. Rotating the phone therefore never resets state (R1).
- **Phone navigation:** a fixed bottom bar with Stats, Actions, Spells, Rolls and More (R2).
- **Everything urgent at the top:** hit points, damage entry, roll results and Save/Cancel sit at the top of the screen, where the on-screen keyboard can't cover them (R3, R4).
- **Touch sizing from the shared theme:** dice buttons are always visible, and controls grow to 44px on devices with a touch screen (R5).
- **Restore from the browser's own storage:** one stored character, written on every committed change, with edits held back until Save (R6, R7).

Decisions are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.8, Node 22

**Primary Dependencies**: React 19, React Router 7 (SSR), Tailwind CSS 4.3, lucide-react. No new production dependencies. One new development dependency: `@playwright/test` (R9).

**Storage**: browser `localStorage`, two keys ([data-model.md](./data-model.md)). Nothing new on the server.

**Testing**: Vitest 4 (`environment: node`) for the pure modules. Playwright for layout, touch sizes and restore. A real iPhone and Android phone for what emulation can't show.

**Target Platform**: current Safari on iPhone and Chrome on Android; desktop browsers as today.

**Project Type**: web application (one React Router app).

**Performance Goals**: a change made in play is stored in the same update, so SC-008's 1-second allowance is never used up.

**Constraints**:

- The first render must match the server's, so width and storage can't be read while rendering.
- The exported character format is unchanged.
- The desktop arrangement (1,280px and up) is unchanged.

**Scale/Scope**: 2 routes, about 14 existing files changed, 8 new source files, plus tests.

No NEEDS CLARIFICATION items remain.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so **there are no gates to evaluate and it passes by default**. The plan follows the repo's working norms:

- **CI gate:** `pnpm check` must pass.
- **Theme:** shared styles stay in `app/utils/theme.ts`, as complete class strings.
- **Tests stay offline:** nothing calls a real external service.

**Post-design re-check**: no new production dependencies or services. The browser tests join the merge gate, at the owner's request. It still passes.

## Project Structure

### Documentation (this feature)

```text
specs/006-mobile-friendly-ui/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R10
├── data-model.md        # Phase 1: stored character, sections, commit rules
├── quickstart.md        # Phase 1: validation guide
├── contracts/
│   ├── sheet-ui.md      # What each screen region shows and does, by width
│   └── character-store.md # Storage functions and failure behavior
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
app/
├── app.css                        # 16px fields on touch screens; safe-area spacing
├── root.tsx                       # viewport-fit=cover
├── routes/
│   ├── character-generator.tsx    # reopen button, storage notice, smaller phone padding
│   └── character-sheet.tsx        # responsive grid, section visibility, new regions
├── hooks/
│   ├── useCharacterGenerator.ts   # owns the committed character; restore and store
│   └── useCharacterSheet.ts       # edit snapshot, play changes, section, latest roll
├── components/
│   ├── PromptInput.tsx            # stacked full-width buttons on phones
│   ├── SpellEntry.tsx             # two-line row on phones
│   ├── StorageNotice.tsx          # NEW
│   └── character-sheet/
│       ├── BottomNav.tsx          # NEW: bar and More list
│       ├── VitalsStrip.tsx        # NEW: sticky HP / AC / Init, HP panel, Save/Cancel
│       ├── SheetMenu.tsx          # NEW: edit, export, import, PDF edition, back
│       ├── RollToast.tsx          # NEW
│       ├── CharacterSheetHeader.tsx  # row of buttons on tablet/desktop only; confirm long rest
│       ├── CombatStatsBar.tsx     # desktop, plus edit mode at every width
│       ├── AbilityCardsPanel.tsx, LeftStatsPanel.tsx
│       ├── ActionsTab.tsx         # conditions as text; picker fits the screen
│       ├── SpellsTab.tsx          # level jump row; touch slot controls
│       ├── InventoryTab.tsx, FeaturesTab.tsx
│       └── RollHistoryInlinePanel.tsx # natural height on phones; confirm clear
└── utils/
    ├── theme.ts                   # visible dice button; touch sizes
    ├── characterStore.ts          # NEW: read/write/validate the stored character
    ├── playChanges.ts             # NEW: damage, healing, long rest as pure functions
    └── sheetSections.ts           # NEW: section list and tab mapping

tests/
├── characterStore.test.ts         # NEW
├── playChanges.test.ts            # NEW
├── sheetSections.test.ts          # NEW
├── fixtures/sampleCaster.ts       # NEW: level 17 caster, 40+ spells, long name, 3 classes
└── e2e/                           # NEW: *.spec.ts, run by `pnpm test:e2e`
    ├── helpers.ts                 # open a sheet, find overflow and small controls
    ├── layout.spec.ts             # story 1, SC-001
    ├── play.spec.ts               # story 2, SC-002, SC-004
    ├── touch.spec.ts              # story 2, SC-003
    ├── hit-points.spec.ts         # story 3, SC-005
    ├── restore.spec.ts            # story 5, SC-008
    ├── generator.spec.ts          # story 4
    └── edit-export.spec.ts        # story 6, SC-007
playwright.config.ts               # NEW
```

**Structure Decision**: the existing single React Router app. Logic that can be tested without a browser goes in `app/utils/`, and screen regions go in `app/components/character-sheet/`, as today. The unused floating `RollHistoryPanel` component is left alone apart from its exported type, which is still in use.

### Order of work (tasks.md will refine it)

1. **Foundations:** `sheetSections.ts`, `playChanges.ts`, theme changes, the caster fixture and the Playwright setup.
2. **Story 1 (P1):** responsive grid, bottom bar, vitals strip (display only), phone spell rows.
3. **Story 2 (P1):** visible dice, roll toast, touch sizes. *Stories 1 and 2 together are the first version worth releasing.*
4. **Story 3 (P2):** HP panel, number keyboards, confirmations.
5. **Story 5 (P2):** edit snapshot, storage, restore, reopen button.
6. **Story 4 (P2):** generator page.
7. **Story 6 (P3):** menu, edit-mode layout, export fixes.
8. `pnpm check`, `pnpm test:e2e`, then the real-phone checks. Update the README, which claims responsive design already and lists persistence as a future enhancement.

## Existing bugs this work must fix

| Bug today | Why it matters here |
|---|---|
| Cancel in edit mode wiped everything since the sheet opened. **Fixed on `master` (spec 005) by the `beforeEdit` copy**, but spell slots, hit dice and long rests used *while* editing are still undone by Cancel. | `beforeEdit` is the snapshot in R7. Changes made in play must update it too. |
| Going back to the generator drops every change made on the sheet. | FR-020 needs the latest version to reopen. |
| Import on the sheet skips the old-format conversion that import on the generator does. | Both, and restore, share one check (R6). |
| Exported files are released immediately after the download starts, which can cancel it on iPhone. | FR-016 needs export to work on phones (R10). |

## Risks

| Risk | Mitigation |
|---|---|
| Emulated phones run Chromium, not Safari. Zoom on focus, the keyboard and the home-indicator area can differ. | Quickstart step 4 on a real iPhone, before merging. |
| Safari can clear a site's stored data after about 7 days without a visit. | The app opens on the generator as usual. JSON export remains the backup, and the README says so. |
| Always-visible dice make the desktop sheet busier. | They're dimmed until hover or focus. The arrangement doesn't change. |
| 44px rows make the Stats section long on phones. | It's one scroll with HP pinned. Sizes grow only on touch devices. |
| Changing how edits and play changes are saved could break existing behavior. | The rules are pure functions with unit tests, and land before any storage code uses them. |

## Complexity Tracking

No constitution violations to justify.
