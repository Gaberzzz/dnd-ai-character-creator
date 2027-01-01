# Quickstart: Validate Casting Spells

Expected behavior is in [contracts/play-rules.md](./contracts/play-rules.md) and [contracts/sheet-ui.md](./contracts/sheet-ui.md). No OpenRouter key is needed.

## 1. Automated checks

```bash
pnpm install
```

```bash
pnpm check
```

The browser tests need Chromium. Install it once with `pnpm exec playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_PATH`.

| Test file | Checks |
|---|---|
| `tests/spellGrowth.test.ts` | Each growth wording in the SRD against its table, the unclear ones, cantrips at 1, 5, 11 and 17 |
| `tests/spellRolls.test.ts` | The rolls, notes and ways to cast in the contract |
| `tests/concentration.test.ts` | The DC for damage 1 to 100, and every transition |
| `tests/playChanges.test.ts` | Casting with each kind of slot; damage and rests while concentrating; today's numbers unchanged |
| `tests/undo.test.ts` | Each new change undone exactly |
| `tests/lifeState.test.ts`, `characterStore.test.ts`, `characterDraft.test.ts` | Concentration ends at 0 HP, comes back as written, drops when damaged, and survives a level-up |
| `tests/pdfFieldMapping.test.ts` | Both PDFs the same, except grown cantrip damage |
| `tests/e2e/casting.spec.ts` | The steps below, on phone and desktop |
| `tests/e2e/layout.spec.ts`, `touch.spec.ts` | No overflow or small targets with a list open, and while concentrating with a save due |

## 2. Play it

Run `pnpm dev` in a 375×667 window. Import a level 5 Cleric with 38 HP, Wisdom 16, the ability "WIS" and every slot unused. Give them Sacred Flame (saved as `1d8 radiant`), Bless, Cure Wounds, Detect Magic (ritual), Hold Person and Spirit Guardians, with their SRD texts.

1. Open Spells. **Expected**: "4 of 4 left", "3 of 3 left" and "2 of 2 left".
2. Cast Cure Wounds with a 2nd-level slot. **Expected**: 2 of 3 left, and a healing roll of 2d8 + 3, in three taps.
3. Cast Bless with a 1st-level slot. **Expected**: "Concentrating: Bless" in every section.
4. Open Hold Person and tap Cast. **Expected**: "This ends Bless." Cancel. **Expected**: nothing changed.
5. Apply 30 damage. **Expected**: "Save DC 15". Roll it. **Expected**: kept or lost, to match the total.
6. Undo twice. **Expected**: 38 HP, Bless, and no save due.
7. Turn on Stunned. **Expected**: "Stunned ends it", and concentration stays. Turn it off.
8. Apply two hits of 5. **Expected**: two saves, one after the other. Reload. **Expected**: both still due.
9. Mark one as failed in the panel. **Expected**: concentration and the other save are gone.
10. Cast Detect Magic as a ritual. **Expected**: no slot spent, and concentration on Detect Magic.
11. Apply 50 damage. **Expected**: dying, and no concentration. Undo. **Expected**: both as before.
12. Spend both 3rd-level slots and cast Spirit Guardians. **Expected**: "No slots of 3rd level or higher left", and "No slot" still works.
13. Cast Sacred Flame. **Expected**: 2d8 radiant, and "WIS" nowhere near it: it is a DEX save.
14. Take a long rest. **Expected**: the question mentions concentration, and all slots are back. Undo it. **Expected**: everything as before.

## 3. Other characters

1. A Warlock 5 / Wizard 1. **Expected**: a 1st-level spell offers 1st level and the pact slot.
2. Fireball with a 5th-level slot. **Expected**: 10d6. Magic Missile with a 2nd-level slot. **Expected**: its own dice, and the note.
3. Inflict Wounds and Vampiric Touch. **Expected**: attack and damage, and no healing.
4. A file exported before this feature. **Expected**: the same slots left, and exporting it gives the same data.
5. Export both PDFs before and after casting. **Expected**: only the count of used slots differs, as today.

## 4. Keyboard, screen reader and desktop

1. At 1440 pixels, repeat steps 2 to 5 with the keyboard only. **Expected**: everything can be reached, and Escape closes the list and the panel.
2. With a screen reader, repeat steps 3, 5 and 9. **Expected**: each change is read once.
3. Turn on a grayscale filter. **Expected**: available and spent markers, and concentrating and dying, can still be told apart.
